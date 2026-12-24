import Groq from 'groq-sdk';

export interface AiProviderRetryResult<T> {
  value: T;
  attempts: number;
  provider: 'gemini' | 'groq';
}

export class AiProviderRetryError extends Error {
  constructor(
    public readonly attempts: number,
    public readonly lastError: unknown,
    public readonly provider: 'gemini' | 'groq',
  ) {
    super('AI provider request failed');
    this.name = 'AiProviderRetryError';
  }
}

export interface GroqFallbackOptions<T> {
  systemInstruction: string;
  prompt: string;
  jsonResponse: boolean;
  allowEmptyResponse?: boolean;
  parse: (raw: string, finishReason?: string) => T;
  isRetryableParseError?: (error: unknown) => boolean;
}

export interface AiProviderServiceOptions {
  groqApiKey?: string;
  groqModel?: string;
  timeoutMs: number;
  groqClient?: Groq;
  log?: (message: string) => void;
}

function getStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  if ('status' in error && typeof (error as { status?: unknown }).status === 'number') {
    return (error as { status: number }).status;
  }
  if ('statusCode' in error && typeof (error as { statusCode?: unknown }).statusCode === 'number') {
    return (error as { statusCode: number }).statusCode;
  }
  if ('code' in error && typeof (error as { code?: unknown }).code === 'number') {
    return (error as { code: number }).code;
  }
  return undefined;
}

function isNetworkOrTimeoutError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const record = error as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof record.name === 'string' ? record.name.toLowerCase() : '';
  const code = typeof record.code === 'string' ? record.code.toUpperCase() : '';
  const message = typeof record.message === 'string' ? record.message.toLowerCase() : '';
  return (
    name.includes('timeout') ||
    name === 'aborterror' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'EAI_AGAIN' ||
    message.includes('timeout') ||
    message.includes('timed out') ||
    message.includes('network') ||
    message.includes('fetch failed')
  );
}

export function isEligibleForGroqFallback(error: unknown): boolean {
  const status = getStatus(error);
  if (status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  if (isNetworkOrTimeoutError(error)) return true;
  if (typeof error !== 'object' || error === null) return false;
  const message = error instanceof Error ? error.message : '';
  const lower = message.toLowerCase();
  return lower.includes('resource_exhausted') || lower.includes('quota exceeded');
}

export class AiProviderService {
  private groqClient: Groq | undefined;
  private readonly groqApiKey: string | undefined;
  private readonly groqModel: string;
  private readonly timeoutMs: number;
  private readonly log: (message: string) => void;

  constructor(options: AiProviderServiceOptions) {
    this.groqApiKey = options.groqApiKey?.trim() || undefined;
    this.groqModel = options.groqModel?.trim() || 'openai/gpt-oss-120b';
    this.timeoutMs = options.timeoutMs;
    this.groqClient = options.groqClient;
    this.log = options.log || ((message: string) => console.log(message));
  }

  private getGroqClient(): Groq | undefined {
    if (!this.groqApiKey && !this.groqClient) return undefined;
    if (!this.groqClient) {
      this.groqClient = new Groq({
        apiKey: this.groqApiKey,
        timeout: this.timeoutMs,
        maxRetries: 0,
      });
    }
    return this.groqClient;
  }

  async execute<T>(
    geminiRequest: () => Promise<T>,
    groqOptions: GroqFallbackOptions<T> | null,
    maxGeminiRetries: number,
  ): Promise<AiProviderRetryResult<T>> {
    let geminiAttempts = 0;
    for (let attempt = 0; attempt <= maxGeminiRetries; attempt++) {
      geminiAttempts = attempt + 1;
      try {
        const value = await geminiRequest();
        this.log('[AI] Gemini request successful');
        return { value, attempts: geminiAttempts, provider: 'gemini' };
      } catch (error) {
        const status = getStatus(error);
        const isRetryableValidationError = Boolean(
          groqOptions?.isRetryableParseError?.(error),
        );
        const isGeminiServerRetry =
          status === 500 ||
          status === 502 ||
          status === 503 ||
          status === 504 ||
          status === 408 ||
          isNetworkOrTimeoutError(error);
        if (
          (isGeminiServerRetry || isRetryableValidationError) &&
          attempt < maxGeminiRetries
        ) {
          const backoffMs = Math.min(250 * 2 ** attempt + Math.floor(Math.random() * 150), 2000);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }
        if (!groqOptions || (!isRetryableValidationError && !isEligibleForGroqFallback(error))) {
          if (isRetryableValidationError) throw error;
          throw new AiProviderRetryError(geminiAttempts, error, 'gemini');
        }

        const groqClient = this.getGroqClient();
        if (!groqClient) {
          this.log('[AI] Groq fallback unavailable: GROQ_API_KEY is missing');
          this.log('[AI] All providers unavailable');
          if (isRetryableValidationError) throw error;
          throw new AiProviderRetryError(geminiAttempts, error, 'gemini');
        }

        const reason = isRetryableValidationError
          ? 'Gemini lesson failed quality validation'
          : status === 429
            ? 'Gemini rate limit exceeded'
            : getStatus(error)
              ? `Gemini HTTP ${getStatus(error)}`
              : 'Gemini temporary failure';
        this.log(`[AI] Gemini quota or temporary failure (${reason}), switching to Groq`);

        try {
          const completion = await groqClient.chat.completions.create(
            {
              model: this.groqModel,
              messages: [
                { role: 'system', content: groqOptions.systemInstruction },
                { role: 'user', content: groqOptions.prompt },
              ],
              ...(groqOptions.jsonResponse
                ? { response_format: { type: 'json_object' as const } }
                : {}),
            },
            { timeout: this.timeoutMs, maxRetries: 0 },
          );
          const raw = completion.choices[0]?.message?.content?.trim();
          if (!raw && !groqOptions.allowEmptyResponse) throw new Error('Groq returned an empty response.');
          const value = groqOptions.parse(raw ?? '', completion.choices[0]?.finish_reason ?? undefined);
          this.log('[AI] Groq fallback successful');
          return { value, attempts: geminiAttempts, provider: 'groq' };
        } catch (groqError) {
          this.log('[AI] All providers unavailable');
          if (groqOptions.isRetryableParseError?.(groqError)) {
            throw groqError;
          }
          throw new AiProviderRetryError(geminiAttempts, groqError, 'groq');
        }
      }
    }
    throw new Error('Unexpected exit from AI provider execution');
  }
}
