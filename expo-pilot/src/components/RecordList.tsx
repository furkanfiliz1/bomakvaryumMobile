import { useState, type ReactNode } from 'react';
import { Text } from 'react-native';
import {
  CompactList,
  CompactRow,
  ListHeading,
  ListToolbar,
  type RowAction,
} from './CompactList';
import { ListFilters, allOption, type FilterField } from './ListFilters';
import { type Option } from './choice';
import { Card, Notice, number, styles, type valueColors } from './ui';

export type RecordRow = {
  id: string;
  title: string;
  subtitle?: string;
  value?: string;
  detail?: string;
  search?: string;
  status?: string;
  tags?: Record<string, string>;
  tone?: keyof typeof valueColors;
  amount?: number;
};

export function RecordList({
  title,
  searchLabel,
  rows,
  primary,
  filters = [],
  loading,
  error,
  onAdd,
  addLabel,
  open,
  summary,
  actions,
  rowActions,
}: {
  title: string;
  searchLabel: string;
  rows: RecordRow[];
  primary?: { label: string; options: Option[]; initial?: string };
  filters?: FilterField[];
  loading?: boolean;
  error?: string;
  onAdd?: () => void;
  addLabel?: string;
  open?: (id: string) => void;
  summary?: (rows: RecordRow[]) => ReactNode;
  actions?: (rows: RecordRow[]) => ReactNode;
  rowActions?: (id: string) => RowAction[];
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(primary?.initial || '');
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  const term = search.trim().toLocaleLowerCase('tr');
  const matching = rows.filter(
    (row) =>
      (!status || row.status === status) &&
      Object.entries(selected).every(
        ([key, value]) =>
          !value ||
          row.tags?.[key] === value ||
          (key === 'period' && row.tags?.[key]?.startsWith(value)),
      ) &&
      [row.title, row.subtitle, row.search, row.value]
        .join(' ')
        .toLocaleLowerCase('tr')
        .includes(term),
  );
  const heading = (
    <ListHeading
      title={analysis ? title + ' · Analiz' : title}
      subtitle={number(matching.length) + ' kayıt'}
      analysis={analysis}
      onAnalysis={summary ? () => setAnalysis(!analysis) : undefined}
      onAdd={onAdd}
      addLabel={addLabel}
    />
  );
  return (
    <>
      <CompactList
        rows={analysis ? [] : matching}
        rowKey={(row) => row.id}
        header={
          <>
            {heading}
            {analysis && summary ? (
              <Card>{summary(matching)}</Card>
            ) : (
              <>
                <ListToolbar
                  searchLabel={searchLabel}
                  search={search}
                  onSearch={setSearch}
                  selectionLabel={primary?.label || 'Durum'}
                  options={primary ? [allOption, ...primary.options] : []}
                  value={status}
                  onSelect={setStatus}
                  onFilters={
                    filters.length ? () => setFilterOpen(true) : undefined
                  }
                  filterCount={Object.values(selected).filter(Boolean).length}
                />
                {actions?.(matching)}
              </>
            )}
            {!!error && <Notice warning>{error}</Notice>}
          </>
        }
        empty={
          analysis ? undefined : loading ? 'Yükleniyor…' : 'Eşleşen kayıt yok.'
        }
        renderRow={(row) => (
          <CompactRow
            title={row.title}
            subtitle={row.subtitle}
            value={row.value || ''}
            detail={row.detail}
            tone={row.tone}
            actions={rowActions?.(row.id)}
            onPress={open ? () => open(row.id) : undefined}
          />
        )}
      />
      {filterOpen && (
        <ListFilters
          fields={filters}
          values={selected}
          onClose={() => setFilterOpen(false)}
          onApply={(value) => {
            setSelected(value);
            setFilterOpen(false);
          }}
        />
      )}
    </>
  );
}

export function SummaryLine({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <Text style={styles.label}>
      {label} · {value}
    </Text>
  );
}
