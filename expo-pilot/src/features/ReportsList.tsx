import { useState } from 'react';
import { Platform, Share } from 'react-native';
import {
  options,
  useReportRows,
  type Mode,
} from '../../../src/v2/mobile/useReportRows';
import { reportText } from '../../../src/v2/mobile/reportExport';
import { calendarDay, reportYears } from '../../../src/v2/utils/reportPeriod';
import { RecordList } from '../components/RecordList';
import { Choice } from '../components/BusinessFormUI';
import { Button, Notice } from '../components/ui';

export function ReportsList() {
  const [mode, setMode] = useState<Mode>();
  if (!mode)
    return (
      <RecordList
        title="Raporlar"
        searchLabel="Rapor ara"
        rows={options.map(([id, title]) => ({ id, title }))}
        open={(id) => setMode(options.find((option) => option[0] === id)?.[0])}
      />
    );
  return (
    <ReportDetails key={mode} mode={mode} back={() => setMode(undefined)} />
  );
}

function ReportDetails({ mode, back }: { mode: Mode; back: () => void }) {
  const current = calendarDay(new Date()).slice(0, 7);
  const [period, setPeriod] = useState(current);
  const [error, setError] = useState(false);
  const { rows, ready } = useReportRows(mode, period);
  const title = options.find((item) => item[0] === mode)![1];
  const periods = [
    { id: '', name: 'Tüm dönemler' },
    { id: current, name: 'Bu ay' },
    ...reportYears()
      .flatMap((year) => [
        { id: String(year), name: String(year) },
        ...Array.from({ length: 12 }, (_, index) => {
          const month = String(index + 1).padStart(2, '0');
          return { id: year + '-' + month, name: month + '/' + year };
        }),
      ])
      .filter((item) => item.id !== current),
  ];
  return (
    <RecordList
      title={title}
      searchLabel="Rapor satırı ara"
      rows={
        ready
          ? rows.map((row, index) => ({
              id: row.label + index,
              title: row.label,
              value: row.value,
              subtitle: row.detail,
            }))
          : []
      }
      loading={!ready}
      actions={(visible) => (
        <>
          <Button outline onPress={back}>
            Raporlara dön
          </Button>
          {mode !== 'stock' && (
            <Choice
              label="Dönem"
              value={period}
              options={periods}
              onChange={setPeriod}
            />
          )}
          {mode === 'profit' && (
            <Notice>
              Net sonuç kayıtlı alış maliyeti ve giderlerle hesaplanır.
            </Notice>
          )}
          {error && <Notice warning>Rapor paylaşılamadı.</Notice>}
          {!!visible.length && (
            <Button
              outline
              onPress={async () => {
                try {
                  const text = reportText(
                    visible.map((row) => ({
                      label: row.title,
                      value: row.value || '',
                      detail: row.subtitle || '',
                    })),
                  );
                  if (Platform.OS === 'web') {
                    const url = URL.createObjectURL(
                      new Blob(['\uFEFF', text], {
                        type: 'text/csv;charset=utf-8',
                      }),
                    );
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'bom-' + mode + '.csv';
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  } else await Share.share({ title, message: text });
                } catch {
                  setError(true);
                }
              }}
            >
              {Platform.OS === 'web' ? 'CSV indir' : 'Raporu paylaş'}
            </Button>
          )}
        </>
      )}
    />
  );
}
