export type SyllabusSaveResult =
  | { status: 'saved'; roadmapId: string }
  | { status: 'upload-failed'; error: unknown }
  | { status: 'cleanup-failed'; error: unknown }
  | { status: 'save-failed'; error: unknown; storagePath?: string };

export async function saveReviewedSyllabus(options: {
  includePdf: boolean;
  file: File | null;
  storagePath: string;
  upload: (file: File) => Promise<string>;
  remove: (storagePath: string) => Promise<void>;
  save: (storagePath?: string) => Promise<string>;
}): Promise<SyllabusSaveResult> {
  let storagePath: string | undefined;

  if (options.includePdf) {
    if (!options.file) {
      return {
        status: 'upload-failed',
        error: new Error('Select a PDF file or continue without one.'),
      };
    }
    try {
      const uploadedPath = await options.upload(options.file);
      if (uploadedPath !== options.storagePath) {
        throw new Error('The uploaded PDF path did not match the reviewed roadmap.');
      }
      storagePath = uploadedPath;
    } catch (error) {
      return { status: 'upload-failed', error };
    }
  } else {
    try {
      await options.remove(options.storagePath);
    } catch (error) {
      return { status: 'cleanup-failed', error };
    }
  }

  try {
    return {
      status: 'saved',
      roadmapId: await options.save(storagePath),
    };
  } catch (error) {
    return { status: 'save-failed', error, storagePath };
  }
}
