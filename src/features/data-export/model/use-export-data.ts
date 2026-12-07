import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { backend, sync } from '@/shared/api';
import { downloadOnWeb } from '@/shared/lib';
import { recordsToCsv, toBackupJson } from './serialize';

export type ExportFormat = 'json' | 'csv';

const MIME: Record<ExportFormat, string> = { json: 'application/json', csv: 'text/csv' };

const shareFile = async (format: ExportFormat) => {
  // 다섯 목록을 동시에 받습니다. CSV는 인증 목록이 필요 없어 빈 배열로 대신합니다.
  const [places, records, checklist, trips, checkins] = await Promise.all([
    backend.places.list(),
    backend.records.list(),
    backend.checklist.list(),
    backend.trips.list(),
    format === 'json' ? backend.checkins.list() : [],
  ]);
  // 끊긴 채로 한 번도 받지 못한 목록이 있으면 대기 중인 변경만 담긴 불완전한 파일이 되므로 멈춥니다.
  const needed = ['places', 'records', 'checklist', 'trips'] as const;
  if (!sync.hasSnapshot(format === 'json' ? [...needed, 'checkins'] : ['records'])) {
    throw new Error('Incomplete export');
  }
  const content =
    format === 'csv'
      ? recordsToCsv(records)
      : toBackupJson(places, records, checklist, new Date().toISOString(), trips, checkins);
  const name = `newworld-${dayjs().format('YYYYMMDD-HHmmss')}.${format}`;
  // 웹 데모는 파일 폴더와 공유 창이 없어 바로 내려받습니다.
  if (Platform.OS === 'web') {
    downloadOnWeb(new Blob([content], { type: MIME[format] }), name);
    return;
  }
  // 캐시 폴더에 잠깐 파일을 만들어 공유 창에 넘깁니다.
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: MIME[format],
      dialogTitle: '신세계 내보내기',
    });
    // 공유가 끝나면(성공·취소 모두) 개인 기록 사본을 기기에 남기지 않습니다.
  } finally {
    if (file.exists) file.delete();
  }
};

/** useMutation으로 감싸 화면이 isPending으로 버튼에 돌림표를 보여 줄 수 있게 합니다. */
export const useExportData = () => useMutation({ mutationFn: shareFile });
