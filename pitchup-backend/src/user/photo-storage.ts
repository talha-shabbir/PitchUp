import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join } from 'path';

/** Uploaded files live here, outside src and dist so a rebuild never deletes them. */
export const uploadsDir = () =>
  process.env.UPLOADS_DIR || join(process.cwd(), 'uploads');

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Finds the image type from the file's first bytes. The file name and
 * content type are written by the sender, so they can't be trusted.
 */
export function imageExtension(data: Buffer): 'jpg' | 'png' | null {
  if (data.subarray(0, JPEG.length).equals(JPEG)) return 'jpg';
  if (data.subarray(0, PNG.length).equals(PNG)) return 'png';
  return null;
}

/** Saves and deletes profile pictures on disk. */
@Injectable()
export class PhotoStorage {
  /** Returns the new file's name, which is what the database stores. */
  async save(data: Buffer): Promise<string> {
    const extension = imageExtension(data);
    if (!extension) {
      throw new BadRequestException('Please choose a JPEG or PNG photo');
    }
    // A random name can't be guessed, and a new photo gets a new address,
    // so phones never show an old cached picture.
    const fileName = `${randomUUID()}.${extension}`;
    await mkdir(uploadsDir(), { recursive: true });
    await writeFile(join(uploadsDir(), fileName), data);
    return fileName;
  }

  async remove(fileName: string): Promise<void> {
    // A file that is already gone is fine: it was going to be deleted anyway.
    await unlink(join(uploadsDir(), fileName)).catch(() => undefined);
  }
}
