import xlsx from 'xlsx';
import path from 'node:path';
import fs from 'node:fs';
import type { SeasonOption } from '../../shared/types';

export const ovrBonusMap: Record<string, number> = {};
export const maxPlusMap: Record<string, number> = {};
const seasonsList: SeasonOption[] = [];

export function loadExcelData(): void {
  const excelPath = path.resolve(__dirname, '../../Workbook1.xlsx');

  if (fs.existsSync(excelPath)) {
    try {
      const workbook = xlsx.readFile(excelPath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = xlsx.utils.sheet_to_json<Array<string | number | undefined>>(sheet, { header: 1 });

      // Rows format: [ 'MÙA THẺ', 'CẤP THẺ CỘNG TỐI ĐA', 'Cộng chỉ số' ]
      for (let i = 1; i < data.length; i += 1) {
        const row = data[i];
        if (!row || !row[0]) continue;
        const tag = String(row[0]).trim().toLowerCase();
        const maxPlus = parseInt(String(row[1] ?? ''), 10) || 5;
        const bonus = parseInt(String(row[2] ?? ''), 10) || 0;

        ovrBonusMap[tag] = bonus;
        maxPlusMap[tag] = maxPlus;
        seasonsList.push({
          id: tag,
          name: tag.toUpperCase(),
          maxPlus,
          bonus
        });
      }
      console.log(`✅ Loaded ${seasonsList.length} seasons from Workbook1.xlsx`);
    } catch (err) {
      console.error('❌ Error reading Workbook1.xlsx:', err instanceof Error ? err.message : err);
    }
  } else {
    console.warn('⚠️ Workbook1.xlsx not found at', excelPath);
  }
}

// Initial load
loadExcelData();

export function getOvrBonus(seasonTag?: string): number {
  if (!seasonTag) return 0;
  const tag = String(seasonTag).trim().toLowerCase();
  return ovrBonusMap[tag] || 0;
}

export function getMaxPlus(seasonTag?: string): number {
  if (!seasonTag) return 5;
  const tag = String(seasonTag).trim().toLowerCase();
  return maxPlusMap[tag] || 5;
}

export function getAllSeasons(): SeasonOption[] {
  return seasonsList;
}
