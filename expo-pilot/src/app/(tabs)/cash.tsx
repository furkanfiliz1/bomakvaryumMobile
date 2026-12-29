import { DataProvider } from '../../../../src/v2/mobile/data';
import { CashForm } from '../../../../src/v2/mobile/FinanceForms';
import { cashService } from '../../../../src/v2/services/cashService';
import type { CashTransaction } from '../../../../src/v2/types/cash';
import { RemoveAction, useRowRemoval } from '../../components/RemoveAction';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  displayDate,
  inPeriod,
  type CalendarValue,
} from '../../../../src/v2/utils/reportPeriod';
import {
  CompactList,
  CompactRow,
  ListHeading,
  ListToolbar,
} from '../../components/CompactList';
import { ListFilters, allOption } from '../../components/ListFilters';
import { Panel } from '../../components/choice';
import {
  Button,
  Card,
  color,
  Loading,
  Notice,
  Page,
  money,
  amountTone,
  number,
  styles,
} from '../../components/ui';
import { periodOptions, personOptions } from '../../features/financeList';
import { usePilot } from '../../features/session';

const kinds = [
  allOption,
  { id: 'income', name: 'Giriş' },
  { id: 'expense', name: 'Çıkış' },
];
const time = (date: CalendarValue) =>
  (typeof date === 'string'
    ? Date.parse(date)
    : date instanceof Date
      ? +date
      : date?.toDate().getTime()) || 0;

export default function Cash() {
  const { data, dataError, refresh } = usePilot();
  const removal = useRowRemoval();
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [editing, setEditing] = useState<CashTransaction | null>();
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
        <Button onPress={refresh}>Tekrar yükle</Button>
      </Page>
    );
  if (!data) return <Loading />;

  const movements = data.finance.cash;
  const term = search.trim().toLocaleLowerCase('tr');
  const operators = personOptions(
    movements.map((row) => ({ id: row.userId, name: row.username })),
  );
  const matches = movements
    .filter(
      (row) =>
        (!kind || row.type === kind) &&
        (!filters.operator || row.userId === filters.operator) &&
        inPeriod(row.createdAt, filters.period || '') &&
        [row.description, row.username]
          .join(' ')
          .toLocaleLowerCase('tr')
          .includes(term),
    )
    .sort((a, b) => time(b.createdAt) - time(a.createdAt));
  const signedAmount = (row: (typeof movements)[number]) =>
    (row.type === 'income' ? 1 : -1) * Number(row.amount || 0);
  const balance = movements.reduce((sum, row) => sum + signedAmount(row), 0);
  const income = matches.reduce(
    (sum, row) => sum + (row.type === 'income' ? Number(row.amount || 0) : 0),
    0,
  );
  const outflow = matches.reduce(
    (sum, row) => sum + (row.type === 'expense' ? Number(row.amount || 0) : 0),
    0,
  );
  const totals = new Map<
    string,
    { id: string; name: string; amount: number }
  >();
  for (const row of matches) {
    const id = row.userId || '';
    const item = totals.get(id) || {
      id,
      name: row.username || 'Kullanıcı belirtilmemiş',
      amount: 0,
    };
    item.amount += signedAmount(row);
    totals.set(id, item);
  }
  const detail = selected && movements.find((row) => row.id === selected);
  const heading = (
    <ListHeading
      title={analysis ? 'Kasa analizi' : 'Kasa'}
      subtitle={number(matches.length) + ' hareket'}
      analysis={analysis}
      onAnalysis={() => setAnalysis(!analysis)}
      onAdd={() => setEditing(null)}
      addLabel="Kasa hareketi ekle"
    />
  );
  const balanceCard = (
    <View style={local.balance}>
      <Text style={styles.muted}>Ana kasa · Tüm dönemler</Text>
      <Text style={local.amount}>{money(balance)}</Text>
    </View>
  );

  return (
    <>
      {analysis ? (
        <CompactList
          rows={[...totals.values()].sort((a, b) => b.amount - a.amount)}
          rowKey={(row) => row.id}
          header={
            <>
              {heading}
              {balanceCard}
              <Card>
                <Text style={styles.label}>Seçili hareketlerin özeti</Text>
                <Text style={styles.muted}>
                  Giriş {money(income)} · Çıkış {money(outflow)}
                </Text>
                <Text style={styles.muted}>
                  Net hareket {money(income - outflow)}
                </Text>
              </Card>
              <Text style={styles.label}>Kullanıcıya göre net hareket</Text>
            </>
          }
          empty="Eşleşen kasa hareketi yok."
          renderRow={(row) => (
            <CompactRow
              title={row.name}
              value={money(row.amount)}
              tone={amountTone(row.amount)}
            />
          )}
        />
      ) : (
        <CompactList
          rows={matches}
          rowKey={(row) => row.id!}
          header={
            <>
              {heading}
              {balanceCard}
              <ListToolbar
                searchLabel="Hareket ara"
                search={search}
                onSearch={setSearch}
                selectionLabel="Hareket tipi"
                options={kinds}
                value={kind}
                onSelect={setKind}
                onFilters={() => setFilterOpen(true)}
                filterCount={Object.values(filters).filter(Boolean).length}
              />
            </>
          }
          empty="Eşleşen kasa hareketi yok."
          renderRow={(row) => (
            <CompactRow
              title={
                row.description ||
                (row.type === 'income' ? 'Kasa girişi' : 'Kasa çıkışı')
              }
              subtitle={[displayDate(row.createdAt), row.username]
                .filter(Boolean)
                .join(' · ')}
              value={
                (row.type === 'income' ? '+' : '−') +
                money(Math.abs(signedAmount(row)))
              }
              tone={amountTone(signedAmount(row))}
              actions={
                row.id && !row.expenseId && !row.paymentId
                  ? [
                      {
                        label: 'Düzenle',
                        icon: 'edit-2',
                        onPress: () => {
                          setEditing(row);
                        },
                      },
                      {
                        label: 'Sil',
                        icon: 'trash-2',
                        destructive: true,
                        onPress: () =>
                          removal.open({
                            title: 'Kasa hareketini sil',
                            message: 'Manuel kasa hareketi silinecek.',
                            remove: async () => {
                              await cashService.deleteTransaction(row.id!);
                              refresh();
                            },
                          }),
                      },
                    ]
                  : undefined
              }
              onPress={() => setSelected(row.id)}
            />
          )}
        />
      )}
      {filterOpen && (
        <ListFilters
          fields={[
            {
              key: 'period',
              label: 'Dönem',
              options: periodOptions(movements.map((row) => row.createdAt)),
            },
            { key: 'operator', label: 'Kullanıcı', options: operators },
          ]}
          values={filters}
          onApply={(next) => {
            setFilters(next);
            setFilterOpen(false);
          }}
          onClose={() => setFilterOpen(false)}
        />
      )}
      {removal.dialog}
      {detail && (
        <Panel
          title={detail.type === 'income' ? 'Kasa girişi' : 'Kasa çıkışı'}
          onClose={() => setSelected(undefined)}
        >
          <Card>
            <Text style={styles.heading}>{money(signedAmount(detail))}</Text>
            <Text style={styles.muted}>
              {displayDate(detail.createdAt)}
              {detail.username && ' · ' + detail.username}
            </Text>
            {!!detail.description && (
              <Text style={styles.label}>{detail.description}</Text>
            )}
            <Text style={styles.muted}>
              {detail.expenseId
                ? 'Gidere bağlı'
                : detail.paymentId
                  ? 'Tahsilata bağlı'
                  : 'Manuel hareket'}
            </Text>
          </Card>
          {detail.id && !detail.expenseId && !detail.paymentId && (
            <>
              <Button
                outline
                onPress={() => {
                  setEditing(detail);
                  setSelected(undefined);
                }}
              >
                Düzenle
              </Button>
              <RemoveAction
                label="Kasa hareketini sil"
                message="Manuel hareket kasadan silinecek."
                remove={() => cashService.deleteTransaction(detail.id!)}
                onRemoved={() => {
                  setSelected(undefined);
                  refresh();
                }}
              />
            </>
          )}
        </Panel>
      )}
      {editing !== undefined && (
        <DataProvider>
          <CashForm
            movement={editing || undefined}
            onClose={() => {
              setEditing(undefined);
              refresh();
            }}
          />
        </DataProvider>
      )}
    </>
  );
}

const local = StyleSheet.create({
  balance: {
    borderColor: color.edge,
    borderWidth: 1,
    borderRadius: 15,
    padding: 14,
    overflow: 'hidden',
    gap: 3,
    backgroundColor: color.white,
  },
  amount: {
    color: color.ink,
    fontSize: 27,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
