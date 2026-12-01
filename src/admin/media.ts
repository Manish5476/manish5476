import { supabase } from '../lib/supabase';

type AssetBucket = 'portfolio-media' | 'resumes';

async function optimizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('Your browser could not prepare this image.');
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The image could not be converted to WebP.'));
    }, 'image/webp', 0.82);
  });
}

export async function uploadAdminAsset(
  userId: string,
  bucket: AssetBucket,
  file: File,
): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.');

  let uploadFile: Blob = file;
  let extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'file';
  let contentType = file.type;

  if (bucket === 'portfolio-media') {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPG, PNG, or WebP image.');
    }
    if (file.size > 15 * 1024 * 1024) throw new Error('Choose an image smaller than 15 MB.');
    uploadFile = await optimizeImage(file);
    extension = 'webp';
    contentType = 'image/webp';
    if (uploadFile.size > 5 * 1024 * 1024) {
      throw new Error('The optimized image is still larger than the 5 MB upload limit.');
    }
  } else {
    if (file.type !== 'application/pdf') throw new Error('Choose a PDF file.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Choose a PDF smaller than 5 MB.');
  }

  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { data, error } = await supabase.storage.from(bucket).upload(path, uploadFile, {
    contentType,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from(bucket).getPublicUrl(data.path).data.publicUrl;
}
