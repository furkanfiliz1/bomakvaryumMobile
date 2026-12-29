import { Text } from 'react-native';
import {
  Card,
  Loading,
  Notice,
  number,
  Page,
  styles,
} from '../../components/ui';
import { usePilot } from '../../features/session';
import { dashboardStock } from '../../../../src/v2/utils/mobileDashboard';

export default function Stock() {
  const { data, dataError } = usePilot();
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
      </Page>
    );
  if (!data) return <Loading />;
  const stock = dashboardStock(data.stocks);
  return (
    <Page>
      <Notice>Güncel stok özeti</Notice>
      {stock.groups.map((group) => (
        <Card key={group.name}>
          <Text style={styles.label}>{group.name}</Text>
          <Text style={styles.muted}>
            Net {number(group.exact)} · Tahmini {number(group.estimated)}
            {group.unknown ? ' · Sayım bekliyor' : ''}
          </Text>
        </Card>
      ))}
      {!stock.groups.length && (
        <Text style={styles.muted}>Güncel stok kaydı yok.</Text>
      )}
    </Page>
  );
}
