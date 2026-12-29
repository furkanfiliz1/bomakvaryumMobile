import type { Expense } from '../../../../src/v2/types/expense';
import { RemoveAction, useRowRemoval } from '../../components/RemoveAction';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import {
  categoryFilters,
  categoryKey,
  categoryLabel,
} from '../../../../src/v2/utils/expenseCategories';
import {
  calendarDay,
  displayDate,
  inPeriod,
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
  Loading,
  Notice,
  Page,
  money,
  amountTone,
  number,
  styles,
} from '../../components/ui';
import { ExpenseForm, payments } from '../../features/ExpenseForm';
import { periodOptions, personOptions } from '../../features/financeList';
import { usePilot } from '../../features/session';

const paymentLabel = (value?: string) =>
  payments.find((item) => item.id === value)?.name || value || 'Belirtilmemiş';

export default function Expenses() {
  const { data, dataError, expenseOptions, deleteExpense, refresh } =
    usePilot();
  const removal = useRowRemoval();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  const [form, setForm] = useState(false);
  const [editing, setEditing] = useState<Expense>();
  const [saved, setSaved] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [customers, setCustomers] = useState(new Map<string, string>());
  useEffect(() => {
    let mounted = true;
    expenseOptions().then(
      (options) => {
        if (mounted)
          setCustomers(
            new Map(options.customers.map((item) => [item.id, item.name])),
          );
      },
      () => {},
    );
    return () => {
      mounted = false;
    };
  }, [expenseOptions]);
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
        <Button onPress={refresh}>Tekrar yükle</Button>
      </Page>
    );
  if (!data) return <Loading />;

  const expenses = data.finance.expenses;
  const categories = categoryFilters(
    [],
    expenses.map((row) => row.category),
  );
  const term = search.trim().toLocaleLowerCase('tr');
  const rows = expenses
    .filter(
      (row) =>
        (!category || categoryKey(row.category) === category) &&
        (!filters.payment || row.paymentType === filters.payment) &&
        (!filters.operator || row.userId === filters.operator) &&
        (!filters.customer || row.relatedPartyId === filters.customer) &&
        inPeriod(row.date, filters.period || '') &&
        [
          categoryLabel(row.category),
          row.description,
          row.userName,
          paymentLabel(row.paymentType),
          customers.get(row.relatedPartyId || ''),
        ]
          .join(' ')
          .toLocaleLowerCase('tr')
          .includes(term),
    )
    .sort(
      (a, b) =>
        calendarDay(b.date).localeCompare(calendarDay(a.date)) ||
        (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0),
    );

  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const byCategory = new Map<
    string,
    { id: string; name: string; total: number; count: number }
  >();
  for (const row of rows) {
    const id = categoryKey(row.category);
    const item = byCategory.get(id) || {
      id,
      name: categoryLabel(row.category),
      total: 0,
      count: 0,
    };
    item.total += Number(row.amount || 0);
    item.count++;
    byCategory.set(id, item);
  }
  const detail = selected && expenses.find((row) => row.id === selected);
  const heading = (
    <ListHeading
      title={analysis ? 'Gider analizi' : 'Giderler'}
      subtitle={number(rows.length) + ' gider · ' + money(total)}
      analysis={analysis}
      onAnalysis={() => setAnalysis(!analysis)}
      onAdd={() => {
        setSaved(false);
        setEditing(undefined);
        setForm(true);
      }}
    />
  );

  return (
    <>
      {analysis ? (
        <CompactList
          rows={[...byCategory.values()].sort((a, b) => b.total - a.total)}
          rowKey={(row) => row.id}
          header={
            <>
              {heading}
              <Text style={styles.label}>Kategoriye göre gider</Text>
            </>
          }
          empty="Eşleşen gider yok."
          renderRow={(row) => (
            <CompactRow
              title={row.name}
              subtitle={number(row.count) + ' gider'}
              value={money(row.total)}
              tone={amountTone(-row.total)}
              onPress={() => {
                setCategory(row.id);
                setAnalysis(false);
              }}
            />
          )}
        />
      ) : (
        <CompactList
          rows={rows}
          rowKey={(row) => row.id!}
          header={
            <>
              {heading}
              <ListToolbar
                searchLabel="Gider ara"
                search={search}
                onSearch={setSearch}
                selectionLabel="Kategori"
                options={[allOption, ...categories]}
                value={category}
                onSelect={setCategory}
                onFilters={() => setFilterOpen(true)}
                filterCount={Object.values(filters).filter(Boolean).length}
              />
              {saved && <Notice>Gider kaydedildi.</Notice>}
            </>
          }
          empty="Eşleşen gider yok."
          renderRow={(row) => (
            <CompactRow
              title={categoryLabel(row.category)}
              subtitle={[displayDate(row.date), row.description || row.userName]
                .filter(Boolean)
                .join(' · ')}
              value={money(Number(row.amount || 0))}
              tone={amountTone(-Number(row.amount || 0))}
              detail={
                row.paymentType ? paymentLabel(row.paymentType) : undefined
              }
              actions={
                row.id
                  ? [
                      {
                        label: 'Düzenle',
                        icon: 'edit-2',
                        onPress: () => {
                          setEditing(row);
                          setForm(true);
                        },
                      },
                      {
                        label: 'Sil',
                        icon: 'trash-2',
                        destructive: true,
                        onPress: () =>
                          removal.open({
                            title: 'Gideri sil',
                            message:
                              'Gider ve varsa ona bağlı kasa hareketi silinecek.',
                            remove: async () => {
                              await deleteExpense(row.id!);
                              setSaved(false);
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
              options: periodOptions(expenses.map((row) => row.date)),
            },
            { key: 'payment', label: 'Ödeme tipi', options: [...payments] },
            {
              key: 'operator',
              label: 'Kullanıcı',
              options: personOptions(
                expenses.map((row) => ({ id: row.userId, name: row.userName })),
              ),
            },
            {
              key: 'customer',
              label: 'Müşteri',
              options: [...customers].map(([id, name]) => ({ id, name })),
            },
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
          title={categoryLabel(detail.category)}
          onClose={() => setSelected(undefined)}
        >
          <Card>
            <Text style={styles.heading}>
              {money(Number(detail.amount || 0))}
            </Text>
            <Text style={styles.muted}>
              {displayDate(detail.date)} · {paymentLabel(detail.paymentType)}
            </Text>
            {!!detail.userName && (
              <Text style={styles.label}>{detail.userName}</Text>
            )}
            {!!detail.relatedPartyId &&
              customers.has(detail.relatedPartyId) && (
                <Text style={styles.muted}>
                  Müşteri · {customers.get(detail.relatedPartyId)}
                </Text>
              )}
            {!!detail.description && (
              <Text style={styles.muted}>{detail.description}</Text>
            )}
          </Card>
          <Button
            outline
            onPress={() => {
              setEditing(detail);
              setSelected(undefined);
              setForm(true);
            }}
          >
            Düzenle
          </Button>
          {detail.id && (
            <RemoveAction
              label="Gideri sil"
              message="Gider ve varsa ona bağlı kasa hareketi silinecek."
              remove={() => deleteExpense(detail.id!)}
              onRemoved={() => {
                setSelected(undefined);
                setSaved(false);
              }}
            />
          )}
        </Panel>
      )}
      {form && (
        <ExpenseForm
          expense={editing}
          onClose={() => setForm(false)}
          onSaved={() => {
            setForm(false);
            setEditing(undefined);
            setAnalysis(false);
            setSearch('');
            setCategory('');
            setFilters({});
            setSaved(true);
          }}
        />
      )}
    </>
  );
}
