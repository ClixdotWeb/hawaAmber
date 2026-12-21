export const dynamic = 'force-dynamic';

import { ok, route, ApiError } from '@/lib/http';
import { requireAdmin } from '@/lib/auth';
import { saveUploadedImage } from '@/lib/file-storage';

// POST /api/admin/upload (multipart, field "file") → { url }
export const POST = route(async (req) => {
  await requireAdmin();
  let form;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError('Upload must be multipart/form-data.', 400);
  }
  const url = await saveUploadedImage(form.get('file'));
  return ok({ url }, 201);
}, 'admin upload');
