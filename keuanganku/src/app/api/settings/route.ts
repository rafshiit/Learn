import { NextResponse } from 'next/server';
import { getDb, getSettingsPublic, handle, readJson, saveSettings } from '@/lib/repo';
import { SettingsInput } from '@/lib/schemas';

export function PUT(req: Request) {
  return handle(async () => {
    const { apiKey, ...rest } = SettingsInput.parse(await readJson(req));
    const { db } = await getDb();
    await saveSettings(db, rest, apiKey === undefined ? undefined : apiKey.trim());
    // API key tidak pernah dikirim balik ke browser — hanya petunjuk 4 karakter awal/akhir.
    return NextResponse.json(await getSettingsPublic(db));
  });
}
