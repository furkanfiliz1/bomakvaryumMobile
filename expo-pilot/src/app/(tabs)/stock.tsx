import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import type { TankStock } from '../../../../src/v2/types/tank';
import { dashboardStock } from '../../../../src/v2/utils/mobileDashboard';
import { displayDate } from '../../../../src/v2/utils/reportPeriod';
import {
  CompactList,
  CompactRow,
  ListHeading,
  ListToolbar,
} from '../../components/CompactList';
import { ListFilters, allOption } from '../../components/ListFilters';
import { OptionList, Panel } from '../../components/choice';
import {
  Button,
  Card,
  Loading,
  Notice,
  Page,
  money,
  number,
  styles,
} from '../../components/ui';
import { usePilot } from '../../features/session';
import { QuickTransfer } from '../../features/QuickTransfer';

const countOptions = [
  allOption,
  { id: 'exact', name: 'Net' },
  { id: 'estimated', name: 'Tahmini' },
  { id: 'unknown', name: 'Sayılmadı' },
  { id: 'zero', name: 'Sıfır stok' },
];
const countKind = (stock: TankStock) =>
  stock.unknown ? 'unknown' : stock.estimated ? 'estimated' : 'exact';
const optionList = (values: string[]) =>
  [...new Set(values.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }))
    .map((name) => ({ id: name, name }));
type StockGroup = {
  id: string;
  name: string;
  location: string;
  grade: string;
  exact: number;
  estimated: number;
  unknown: number;
  stocks: TankStock[];
};

export default function Stock() {
  const router = useRouter();
  const { data, dataError, refresh } = usePilot();
  const [search, setSearch] = useState('');
  const [count, setCount] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [transfer, setTransfer] = useState<{
    sources: TankStock[];
    id?: string;
  }>();
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferSaved, setTransferSaved] = useState(false);
  function startTransfer(stocks: TankStock[]) {
    const sources = stocks.filter(
      (stock) => stock.id && !stock.unknown && stock.quantity > 0,
    );
    if (!sources.length) return;
    setTransferSaved(false);
    setTransfer({
      sources,
      id: sources.length === 1 ? sources[0].id : undefined,
    });
  }
  const [picker, setPicker] = useState<{
    stocks: TankStock[];
    action: 'sell' | 'count' | 'manage';
  }>();
  function openStock(id: string, action: 'sell' | 'count' | 'manage') {
    router.navigate({
      pathname: '/records',
      params:
        action === 'sell'
          ? { screen: 'sales', stock: id }
          : {
              screen: 'stock-operations',
              stock: id,
              operation: action === 'count' ? 'count' : '',
            },
    });
  }
  function runGroup(stocks: TankStock[], action: 'sell' | 'count' | 'manage') {
    if (stocks.length === 1 && stocks[0].id) openStock(stocks[0].id, action);
    else setPicker({ stocks, action });
  }
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
        <Button onPress={refresh}>Tekrar yükle</Button>
      </Page>
    );
  if (!data) return <Loading />;

  const tanks = new Map(data.tanks.map((tank) => [tank.id, tank.code]));
  const stocks = data.stocks.filter((stock) =>
    count === 'zero'
      ? !stock.unknown && stock.quantity === 0
      : stock.unknown || stock.quantity > 0,
  );
  const tankCode = (stock: TankStock) =>
    tanks.get(stock.tankId) || stock.tankName || 'Tank';
  const stockGrade = (stock: TankStock) =>
    stock.grade ||
    (stock.size &&
      { small: 'Küçük', medium: 'Orta', large: 'Büyük' }[stock.size]) ||
    'Boy belirtilmemiş';
  const term = search.trim().toLocaleLowerCase('tr');
  const matching = stocks.filter(
    (stock) =>
      (!filters.tank || tankCode(stock) === filters.tank) &&
      (!filters.grade || stockGrade(stock) === filters.grade) &&
      (!filters.category || stock.categoryName === filters.category) &&
      (!count || count === 'zero' || countKind(stock) === count) &&
      [stock.fishTypeName, tankCode(stock), stockGrade(stock), stock.sectionName]
        .join(' ')
        .toLocaleLowerCase('tr')
        .includes(term),
  );
  const groups = new Map<string, StockGroup>();
  for (const stock of matching) {
    const grade = stockGrade(stock);
    const section = stock.sectionName || stock.sectionId || 'main';
    const key = JSON.stringify([
      stock.tankId,
      stock.sectionId || 'main',
      stock.fishTypeId,
      grade,
    ]);
    const group = groups.get(key) || {
      id: key,
      name: stock.fishTypeName || 'Balık',
      location:
        section === 'main' ? tankCode(stock) : tankCode(stock) + ' / ' + section,
      grade,
      exact: 0,
      estimated: 0,
      unknown: 0,
      stocks: [],
    };
    group[countKind(stock)] += stock.unknown ? 1 : stock.quantity;
    group.stocks.push(stock);
    groups.set(key, group);
  }
  const rows = [...groups.values()].sort(
    (a, b) =>
      a.location.localeCompare(b.location, 'tr', { numeric: true }) ||
      a.name.localeCompare(b.name, 'tr'),
  );
  const totals = dashboardStock(matching);
  const heading = (
    <ListHeading
      title={analysis ? 'Stok analizi' : 'Stok yönetimi'}
      subtitle={number(rows.length) + ' stok grubu'}
      analysis={analysis}
      onAnalysis={() => setAnalysis(!analysis)}
    />
  );
  const detail = selected && groups.get(selected);
  const transferStock =
    transfer && data.stocks.find((stock) => stock.id === transfer.id);
  return (
    <>
      {analysis ? (
        <CompactList
          rows={totals.groups}
          rowKey={(_, index) => String(index)}
          header={
            <>
              {heading}
              <Card>
                <Text style={styles.label}>Stok özeti</Text>
                <Text style={styles.muted}>
                  {number(totals.exact)} net · ≈ {number(totals.estimated)}{' '}
                  tahmini
                </Text>
                <Text style={styles.muted}>
                  {number(totals.unknown)} kayıt sayım bekliyor
                </Text>
                <Text style={styles.muted}>
                  Net stok alış maliyeti {money(totals.purchaseCost)}
                </Text>
                <Text style={styles.muted}>
                  Satışa ayrılan stok değeri {money(totals.exactSaleValue)} net ·
                  ≈ {money(totals.estimatedSaleValue)} tahmini
                </Text>
              </Card>
              <Text style={styles.label}>Türe göre stok</Text>
            </>
          }
          empty="Eşleşen stok yok."
          renderRow={(row) => (
            <CompactRow
              title={row.name}
              value={number(row.exact) + ' net'}
              tone={
                row.unknown > 0 || row.estimated > 0
                  ? 'warning'
                  : row.exact > 0
                    ? 'positive'
                    : undefined
              }
              detail={[
                row.estimated > 0 && '≈ ' + number(row.estimated),
                row.unknown > 0 && 'Sayım gerekli',
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          )}
        />
      ) : (
        <CompactList
          rows={rows}
          rowKey={(row) => row.id}
          header={
            <>
              {heading}
              {transferSaved && <Notice>Stok taşındı.</Notice>}
              <ListToolbar
                searchLabel="Stok ara"
                search={search}
                onSearch={setSearch}
                selectionLabel="Sayım durumu"
                options={countOptions}
                value={count}
                onSelect={setCount}
                onFilters={() => setFilterOpen(true)}
                filterCount={Object.values(filters).filter(Boolean).length}
              />
            </>
          }
          empty="Eşleşen stok yok."
          renderRow={(row) => (
            <CompactRow
              title={row.name}
              subtitle={row.location + ' · ' + row.grade}
              value={
                row.exact
                  ? number(row.exact)
                  : row.estimated
                    ? '≈ ' + number(row.estimated)
                    : row.unknown
                      ? '—'
                      : '0'
              }
              detail={[
                row.exact > 0 &&
                  row.estimated > 0 &&
                  '≈ ' + number(row.estimated) + ' tahmini',
                !row.exact && row.estimated > 0 && 'Tahmini',
                row.unknown > 0 && 'Sayım gerekli',
              ]
                .filter(Boolean)
                .join(' · ')}
              marker={
                row.unknown > 0 || row.estimated > 0
                  ? 'warning'
                  : row.exact > 0
                    ? 'positive'
                    : undefined
              }
              maxShortcuts={3}
              actions={[
                ...(row.stocks.some(
                  (item) => item.id && !item.unknown && item.quantity > 0,
                )
                  ? [
                      {
                        label: 'Taşı',
                        icon: 'move' as const,
                        onPress: () => startTransfer(row.stocks),
                      },
                      {
                        label: 'Sat',
                        icon: 'shopping-cart' as const,
                        onPress: () =>
                          runGroup(
                            row.stocks.filter(
                              (item) =>
                                item.id && !item.unknown && item.quantity > 0,
                            ),
                            'sell',
                          ),
                      },
                    ]
                  : []),
                ...(row.stocks.some((item) => item.id)
                  ? [
                      {
                        label: count === 'zero' ? 'İşlemler' : 'Sayım',
                        icon: 'edit-2' as const,
                        onPress: () =>
                          runGroup(
                            row.stocks.filter((item) => item.id),
                            count === 'zero' ? 'manage' : 'count',
                          ),
                      },
                    ]
                  : []),
              ]}
              onPress={() => setSelected(row.id)}
            />
          )}
        />
      )}
      {filterOpen && (
        <ListFilters
          fields={[
            {
              key: 'tank',
              label: 'Tank',
              options: optionList(stocks.map(tankCode)),
            },
            {
              key: 'grade',
              label: 'Boy grubu',
              options: optionList(stocks.map(stockGrade)),
            },
            {
              key: 'category',
              label: 'Kategori',
              options: optionList(stocks.map((row) => row.categoryName || '')),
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
      {picker && (
        <Panel title="Stok grubu seç" onClose={() => setPicker(undefined)}>
          <OptionList
            options={picker.stocks.map((item, index) => ({
              id: item.id!,
              name:
                (item.fishTypeName || 'Balık') +
                ' · ' +
                (item.unknown
                  ? 'Sayım gerekli'
                  : number(item.quantity) + ' adet'),
              detail: [
                item.origin === 'purchase'
                  ? 'Alış'
                  : item.origin === 'own'
                    ? 'Üretim'
                    : undefined,
                item.unitCost == null
                  ? undefined
                  : money(item.unitCost) + ' alış maliyeti',
                'Grup ' + (index + 1),
              ]
                .filter(Boolean)
                .join(' · '),
            }))}
            onChange={(id) => {
              const action = picker.action;
              setPicker(undefined);
              openStock(id, action);
            }}
          />
        </Panel>
      )}
      {(transfer || detail) && (
        <Panel
          title={transfer ? 'Balık taşı' : detail ? detail.name : 'Stok'}
          onClose={() => {
            if (transferBusy) return;
            if (transfer) setTransfer(undefined);
            else setSelected(undefined);
          }}
        >
          {transfer ? (
            transferStock ? (
              <QuickTransfer
                key={transferStock.id}
                source={{ stock: transferStock }}
                data={data}
                onBusy={setTransferBusy}
                onSaved={() => {
                  setTransfer(undefined);
                  setSelected(undefined);
                  setTransferSaved(true);
                  refresh();
                }}
              />
            ) : transfer.id ? (
              <Notice warning>Bu stok artık güncel listede bulunmuyor.</Notice>
            ) : (
              <OptionList
                options={transfer.sources.map((stock) => ({
                  id: stock.id!,
                  name: number(stock.quantity) + ' adet',
                  detail:
                    (stock.estimated ? 'Tahmini' : 'Net') +
                    ' · ' +
                    (stock.origin === 'purchase' ? 'Alış' : 'Üretim') +
                    (stock.unitCost == null ? '' : ' · ' + money(stock.unitCost)),
                }))}
                onChange={(id) => setTransfer({ ...transfer, id })}
              />
            )
          ) : (
            detail && (
              <>
                <Text style={styles.muted}>
                  {detail.location} · {detail.grade}
                </Text>
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  style={{ flexGrow: 0 }}
                >
                  {detail.stocks.map((stock, index) => (
                    <Card key={stock.id || index} style={{ marginBottom: 8 }}>
                      <Text style={styles.label}>
                        {stock.unknown
                          ? 'Sayım gerekli'
                          : (stock.estimated ? '≈ ' : '') +
                            number(stock.quantity) +
                            ' adet'}
                      </Text>
                      <Text style={styles.muted}>
                        Birim alış maliyeti{' '}
                        {stock.unitCost == null ? '—' : money(stock.unitCost)}
                      </Text>
                      <Text style={styles.muted}>
                        Tahmini birim fiyat{' '}
                        {stock.estimatedPrice == null
                          ? '—'
                          : money(stock.estimatedPrice)}
                      </Text>
                      <Text style={styles.muted}>
                        {stock.purpose === 'breeding'
                          ? 'Damızlık'
                          : stock.purpose === 'sale'
                            ? 'Satışa ayrılan stok'
                            : 'Kullanım amacı belirtilmemiş'}
                      </Text>
                      {!!stock.lastUpdated && (
                        <Text style={styles.muted}>
                          Güncelleme {displayDate(stock.lastUpdated)}
                        </Text>
                      )}
                      {stock.id && (
                        <Button
                          outline
                          onPress={() => {
                            setSelected(undefined);
                            router.navigate({
                              pathname: '/records',
                              params: {
                                screen: 'stock-operations',
                                stock: stock.id!,
                              },
                            });
                          }}
                        >
                          Stok işlemleri
                        </Button>
                      )}
                      {stock.id && !stock.unknown && stock.quantity > 0 && (
                        <Button
                          outline
                          icon="move"
                          onPress={() => startTransfer([stock])}
                        >
                          Taşı
                        </Button>
                      )}
                      {stock.id && !stock.unknown && stock.quantity > 0 && (
                        <Button
                          outline
                          onPress={() => {
                            setSelected(undefined);
                            router.navigate({
                              pathname: '/records',
                              params: { screen: 'sales', stock: stock.id! },
                            });
                          }}
                        >
                          Sat
                        </Button>
                      )}
                    </Card>
                  ))}
                </ScrollView>
              </>
            )
          )}
        </Panel>
      )}
    </>
  );
}
