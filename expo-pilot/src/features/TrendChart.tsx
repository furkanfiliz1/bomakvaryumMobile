import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { Card, color, styles } from '../components/ui';

type Month = [string, { sales: number; expenses: number }];
const moneyAxis = new Intl.NumberFormat('tr-TR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const sales = color.teal;
const expenses = color.error;
const monthName = new Intl.DateTimeFormat('tr-TR', {
  month: 'short',
  timeZone: 'UTC',
});

export function TrendChart({ months }: { months: Month[] }) {
  const width = 340;
  const height = 143;
  const left = 40;
  const right = width - 14;
  const top = 10;
  const bottom = height - 25;
  const values = months.flatMap(([, value]) => [value.sales, value.expenses]);
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const x = (i: number) =>
    months.length === 1
      ? (left + right) / 2
      : left + ((right - left) * i) / (months.length - 1);
  const y = (value: number) =>
    bottom - ((bottom - top) * (value - min)) / (max - min);
  const step = Math.max(1, Math.ceil(months.length / 6));
  const singleYear =
    months[0]?.[0].slice(0, 4) === months.at(-1)?.[0].slice(0, 4);
  const xLabel = (month: string) =>
    singleYear && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
      ? monthName.format(new Date(month + '-01T00:00:00Z'))
      : month.slice(5) + '/' + month.slice(2, 4);
  return (
    <Card style={local.card}>
      <Text style={styles.label}>Satış ve giderler</Text>
      {!months.length ? (
        <Text style={styles.muted}>Grafik için dönem kaydı yok.</Text>
      ) : (
        <>
          <Svg
            width="100%"
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            accessibilityLabel="Aylık satış ve gider grafiği"
          >
            {[0, 1, 2, 3].map((mark) => {
              const value = min + ((max - min) * mark) / 3;
              return (
                <ViewLine
                  key={mark}
                  value={moneyAxis.format(value)}
                  left={left}
                  right={right}
                  y={y(value)}
                />
              );
            })}
            {(['sales', 'expenses'] as const).map((key) => (
              <Polyline
                key={key}
                points={months
                  .map(([, data], i) => x(i) + ',' + y(data[key]))
                  .join(' ')}
                stroke={key === 'sales' ? sales : expenses}
                strokeWidth={2}
                fill="none"
              />
            ))}
            {months.map(([month, data], i) => (
              <ChartPoint
                key={month}
                x={x(i)}
                salesY={y(data.sales)}
                expensesY={y(data.expenses)}
                label={i % step === 0 ? xLabel(month) : ''}
                bottom={bottom}
              />
            ))}
          </Svg>
          <View style={local.legend}>
            <Text style={styles.muted}>
              <Text style={{ color: sales }}>● </Text>Satışlar
            </Text>
            <Text style={styles.muted}>
              <Text style={{ color: expenses }}>● </Text>Giderler
            </Text>
          </View>
        </>
      )}
    </Card>
  );
}
function ViewLine({
  value,
  left,
  right,
  y,
}: {
  value: string;
  left: number;
  right: number;
  y: number;
}) {
  return (
    <>
      <Line
        x1={left}
        x2={right}
        y1={y}
        y2={y}
        stroke={color.edge}
        strokeDasharray="2 3"
      />
      <SvgText
        x={left - 5}
        y={y + 3}
        textAnchor="end"
        fill={color.muted}
        fontSize={10}
        fontFamily="sans-serif"
      >
        {value}
      </SvgText>
    </>
  );
}
function ChartPoint({
  x,
  salesY,
  expensesY,
  label,
  bottom,
}: {
  x: number;
  salesY: number;
  expensesY: number;
  label: string;
  bottom: number;
}) {
  return (
    <>
      <Circle
        cx={x}
        cy={salesY}
        r={3}
        fill={color.white}
        stroke={sales}
        strokeWidth={2}
      />
      <Circle
        cx={x}
        cy={expensesY}
        r={3}
        fill={color.white}
        stroke={expenses}
        strokeWidth={2}
      />
      {!!label && (
        <SvgText
          x={x}
          y={bottom + 18}
          textAnchor="middle"
          fill={color.muted}
          fontSize={10}
          fontFamily="sans-serif"
        >
          {label}
        </SvgText>
      )}
    </>
  );
}
const local = StyleSheet.create({
  card: { padding: 12, gap: 3 },
  legend: { flexDirection: 'row', gap: 14 },
});
