import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { isIP, type LookupFunction } from 'node:net';
import { request as httpsRequest } from 'node:https';
import ipaddr from 'ipaddr.js';
import type { AiSecurityConfig } from './aiSecurityConfig';

export type ResourceVerificationDetail =
  | 'reachable'
  | 'unreachable'
  | 'invalid_url'
  | 'unsafe_destination'
  | 'timeout'
  | 'temporarily_unavailable'
  | 'inconclusive'
  | 'safe';

export interface ResourceVerificationResult {
  detail: ResourceVerificationDetail;
  redirects: number;
}

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export interface ResourceHttpResponse {
  statusCode: number;
  location?: string;
}

export interface ResourceRequestOptions {
  connectionTimeoutMs: number;
  maxResponseBytes: number;
  signal: AbortSignal;
}

export type ResourceResolver = (hostname: string) => Promise<ResolvedAddress[]>;
export type ResourceTransport = (
  url: URL,
  method: 'HEAD' | 'GET',
  address: ResolvedAddress,
  options: ResourceRequestOptions,
) => Promise<ResourceHttpResponse>;

const INTERNAL_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.localdomain',
  '.home',
  '.home.arpa',
  '.lan',
  '.corp',
  '.intranet',
  '.arpa',
  '.test',
  '.invalid',
  '.example',
  '.onion',
];

class ResourceTimeoutError extends Error {}
class ResourceAbortError extends Error {}

function isPublicAddress(value: string): boolean {
  try {
    let address = ipaddr.parse(value);
    if (address.kind() === 'ipv6') {
      const ipv6 = address as ipaddr.IPv6;
      if (ipv6.zoneId) return false;
      if (ipv6.isIPv4MappedAddress()) address = ipv6.toIPv4Address();
    }
    return address.range() === 'unicast';
  } catch {
    return false;
  }
}

function getHostName(url: URL): string {
  const host = url.hostname.toLowerCase();
  return host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
}

function parseResourceUrl(input: unknown): URL | ResourceVerificationDetail {
  if (typeof input !== 'string' || input.length === 0 || input.length > 2048) {
    return 'invalid_url';
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return 'invalid_url';
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'unsafe_destination';
  if (url.username || url.password) return 'unsafe_destination';

  const originalHost = getHostName(url);
  const host = originalHost.replace(/\.$/, '');
  if (
    !host ||
    (!host.includes('.') && isIP(host) === 0) ||
    host === 'localhost' ||
    INTERNAL_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    return 'unsafe_destination';
  }
  if (host !== originalHost && isIP(host) === 0) url.hostname = host;
  url.hash = '';

  const expectedPort = url.protocol === 'https:' ? '443' : '80';
  if (url.port && url.port !== expectedPort) return 'unsafe_destination';
  return url;
}

async function defaultResolve(hostname: string): Promise<ResolvedAddress[]> {
  const family = isIP(hostname);
  if (family === 4 || family === 6) {
    return [{ address: hostname, family }];
  }
  const results = await lookup(hostname, { all: true, verbatim: true });
  return results.map((entry) => ({
    address: entry.address,
    family: entry.family === 6 ? 6 : 4,
  }));
}

function createPinnedLookup(address: ResolvedAddress): LookupFunction {
  return (_hostname, options, callback) => {
    if (typeof options === 'object' && options.all) {
      callback(null, [{ address: address.address, family: address.family }]);
      return;
    }
    callback(null, address.address, address.family);
  };
}

function defaultTransport(
  url: URL,
  method: 'HEAD' | 'GET',
  address: ResolvedAddress,
  options: ResourceRequestOptions,
): Promise<ResourceHttpResponse> {
  return new Promise((resolve, reject) => {
    if (options.signal.aborted) {
      reject(new ResourceAbortError());
      return;
    }

    const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(url, {
      method,
      headers: {
        'User-Agent': 'PathCraft-ResourceChecker/2.0',
        Accept: '*/*',
        ...(method === 'GET' ? { Range: 'bytes=0-0' } : {}),
      },
      lookup: createPinnedLookup(address),
      ...(url.protocol === 'https:' && isIP(getHostName(url)) === 0
        ? { servername: getHostName(url) }
        : {}),
      signal: options.signal,
    });

    let settled = false;
    let receivedBytes = 0;
    const settle = (result: ResourceHttpResponse) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectionTimer);
      resolve(result);
    };
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectionTimer);
      reject(error);
    };

    const connectionTimer = setTimeout(
      () => request.destroy(new ResourceTimeoutError()),
      options.connectionTimeoutMs,
    );
    request.on('socket', (socket) => {
      const connectedEvent = url.protocol === 'https:' ? 'secureConnect' : 'connect';
      if (!socket.connecting) {
        clearTimeout(connectionTimer);
      } else {
        socket.once(connectedEvent, () => clearTimeout(connectionTimer));
      }
    });

    request.on('response', (response) => {
      response.on('data', (chunk: Buffer) => {
        receivedBytes += chunk.length;
        if (receivedBytes > options.maxResponseBytes) response.destroy();
      });
      settle({
        statusCode: response.statusCode || 0,
        location: response.headers.location,
      });
      response.destroy();
    });
    request.once('error', (error) => {
      if (error.name === 'AbortError') fail(new ResourceAbortError());
      else fail(error);
    });
    request.end();
  });
}

function isRedirect(statusCode: number): boolean {
  return statusCode === 301 || statusCode === 302 || statusCode === 303 ||
    statusCode === 307 || statusCode === 308;
}

function isReachableStatus(statusCode: number): boolean {
  return statusCode >= 200 && statusCode < 300;
}

function isTemporaryStatus(statusCode: number): boolean {
  return statusCode === 408 || statusCode === 425 || statusCode === 429 || statusCode >= 500;
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new ResourceAbortError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new ResourceAbortError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

class ConcurrencyGate {
  private active = 0;

  constructor(private readonly limit: number) {}

  tryAcquire(): (() => void) | null {
    if (this.active >= this.limit) return null;
    this.active += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active -= 1;
    };
  }
}

export class ResourceUrlVerifier {
  private readonly gate: ConcurrencyGate;
  private readonly resolve: ResourceResolver;
  private readonly transport: ResourceTransport;

  constructor(
    private readonly config: AiSecurityConfig,
    dependencies: { resolve?: ResourceResolver; transport?: ResourceTransport } = {},
  ) {
    this.gate = new ConcurrencyGate(config.resourceConcurrency);
    this.resolve = dependencies.resolve || defaultResolve;
    this.transport = dependencies.transport || defaultTransport;
  }

  async verify(
    input: unknown,
    options: { checkReachability?: boolean; signal?: AbortSignal } = {},
  ): Promise<ResourceVerificationResult> {
    const parsed = parseResourceUrl(input);
    if (typeof parsed === 'string') return { detail: parsed, redirects: 0 };

    const release = this.gate.tryAcquire();
    if (!release) return { detail: 'inconclusive', redirects: 0 };

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.config.resourceTimeoutMs);
    const onAbort = () => controller.abort();
    if (options.signal?.aborted) controller.abort();
    else options.signal?.addEventListener('abort', onAbort, { once: true });

    try {
      const result = await this.checkUrl(
        parsed,
        options.checkReachability !== false,
        new Set<string>(),
        0,
        Date.now() + this.config.resourceTimeoutMs,
        controller.signal,
      );
      return result;
    } catch (error) {
      if (timedOut || error instanceof ResourceTimeoutError) {
        return { detail: 'timeout', redirects: 0 };
      }
      if (options.signal?.aborted || error instanceof ResourceAbortError) {
        return { detail: 'inconclusive', redirects: 0 };
      }
      return { detail: 'temporarily_unavailable', redirects: 0 };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
      release();
    }
  }

  private async checkUrl(
    url: URL,
    checkReachability: boolean,
    visited: Set<string>,
    redirects: number,
    deadline: number,
    signal: AbortSignal,
  ): Promise<ResourceVerificationResult> {
    if (visited.has(url.href)) return { detail: 'inconclusive', redirects };
    visited.add(url.href);
    if (signal.aborted) throw new ResourceAbortError();

    const host = getHostName(url);
    let addresses: ResolvedAddress[];
    try {
      addresses = isIP(host)
        ? [{ address: host, family: isIP(host) === 6 ? 6 : 4 }]
        : await raceAbort(this.resolve(host), signal);
    } catch (error) {
      if (signal.aborted) throw error;
      return { detail: 'temporarily_unavailable', redirects };
    }

    if (addresses.length === 0) return { detail: 'inconclusive', redirects };
    if (
      addresses.some(
        (address) =>
          isIP(address.address) !== address.family || !isPublicAddress(address.address),
      )
    ) {
      return { detail: 'unsafe_destination', redirects };
    }
    if (!checkReachability) return { detail: 'safe', redirects };

    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new ResourceTimeoutError();
    const requestOptions: ResourceRequestOptions = {
      connectionTimeoutMs: Math.min(this.config.resourceConnectTimeoutMs, remainingMs),
      maxResponseBytes: this.config.resourceMaxResponseBytes,
      signal,
    };

    let response: ResourceHttpResponse;
    try {
      response = await raceAbort(
        this.transport(url, 'HEAD', addresses[0], requestOptions),
        signal,
      );
    } catch (error) {
      if (signal.aborted) throw error;
      if (error instanceof ResourceTimeoutError) throw error;
      return { detail: 'temporarily_unavailable', redirects };
    }

    if (isRedirect(response.statusCode)) {
      return this.followRedirect(
        response.location,
        url,
        checkReachability,
        visited,
        redirects,
        deadline,
        signal,
      );
    }

    if (response.statusCode === 403 || response.statusCode === 405) {
      try {
        response = await raceAbort(
          this.transport(url, 'GET', addresses[0], requestOptions),
          signal,
        );
      } catch (error) {
        if (signal.aborted) throw error;
        if (error instanceof ResourceTimeoutError) throw error;
        return { detail: 'temporarily_unavailable', redirects };
      }
      if (isRedirect(response.statusCode)) {
        return this.followRedirect(
          response.location,
          url,
          checkReachability,
          visited,
          redirects,
          deadline,
          signal,
        );
      }
    }

    if (isReachableStatus(response.statusCode)) return { detail: 'reachable', redirects };
    if (isTemporaryStatus(response.statusCode)) {
      return { detail: 'temporarily_unavailable', redirects };
    }
    return { detail: 'unreachable', redirects };
  }

  private async followRedirect(
    location: string | undefined,
    currentUrl: URL,
    checkReachability: boolean,
    visited: Set<string>,
    redirects: number,
    deadline: number,
    signal: AbortSignal,
  ): Promise<ResourceVerificationResult> {
    if (!location) return { detail: 'inconclusive', redirects };
    if (redirects >= this.config.resourceMaxRedirects) {
      return { detail: 'inconclusive', redirects };
    }

    let nextUrl: URL;
    try {
      nextUrl = new URL(location, currentUrl);
    } catch {
      return { detail: 'invalid_url', redirects };
    }
    const parsedNext = parseResourceUrl(nextUrl.href);
    if (typeof parsedNext === 'string') return { detail: parsedNext, redirects };

    return this.checkUrl(
      parsedNext,
      checkReachability,
      visited,
      redirects + 1,
      deadline,
      signal,
    );
  }
}
