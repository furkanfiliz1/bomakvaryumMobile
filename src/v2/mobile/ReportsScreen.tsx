import { confirmAction } from './confirm';
import { Share } from 'react-native';
import { reportText } from './reportExport';
import React, { useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from '../../components/Icon';
import { colors, shadows } from '../../theme';
import { Btn, Card, Choice, Field, Page, ui, money } from './ui';
import { calendarDay, reportYears } from '../utils/reportPeriod';
import { options, useReportRows, type Mode } from './useReportRows';
export function ReportsScreen() {
  const today = calendarDay(new Date());
  const [mode, setMode] = useState<Mode>();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(40);
  const { rows, ready } = useReportRows(mode, period);
  if (!mode)
    return (
      <Page>
        <View style={styles.grid}>
          {options.map(([id, label, icon]) => (
            <TouchableOpacity
              key={id}
              style={styles.tile}
              onPress={() => {
                setMode(id);
                setSearch('');
                setLimit(40);
              }}
            >
              <View style={styles.icon}>
                <Icon name={icon} size={22} color={colors.primary.main} />
              </View>
              <Text style={styles.label}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Page>
    );
  const filtered = rows.filter((r) =>
    (r.label + ' ' + r.detail)
      .toLocaleLowerCase('tr')
      .includes(search.toLocaleLowerCase('tr')),
  );
  return (
    <Page>
      <View style={ui.between}>
        <Text style={ui.label}>{options.find((o) => o[0] === mode)?.[1]}</Text>
        <Btn label="Raporlar" alt onPress={() => setMode(undefined)} />
      </View>
      {mode !== 'stock' ? (
        <Choice
          label="Dönem"
          value={period}
          options={[
            { id: '', name: 'Tüm dönemler' },
            { id: today.slice(0, 7), name: 'Bu ay' },
            ...reportYears().flatMap((y) => [
              { id: String(y), name: String(y) },
              ...Array.from({ length: 12 }, (_, i) => ({
                id: y + '-' + String(i + 1).padStart(2, '0'),
                name: String(i + 1).padStart(2, '0') + '/' + y,
              })),
            ]),
          ].filter((o, i, arr) => arr.findIndex((x) => x.id === o.id) === i)}
          onChange={(v) => {
            setPeriod(v);
            setLimit(40);
          }}
        />
      ) : (
        <Text style={ui.muted}>Güncel envanter · net ve tahmini ayrı</Text>
      )}
      <Field
        label="Ara"
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setLimit(40);
        }}
      />
      {!ready ? (
        <Text style={ui.muted}>Rapor verileri bekleniyor veya okunamadı.</Text>
      ) : (
        <>
          {mode === 'profit' && (
            <Text style={ui.muted}>
              Net sonuç, kayıtlı alış maliyetleri ve giderler üzerinden
              hesaplanır; kendi üretim maliyeti dahil değildir.
            </Text>
          )}
          {!!filtered.length && (
            <View style={ui.between}>
              <Text style={ui.muted}>{filtered.length} kayıt</Text>
              <Btn
                alt
                label="Raporu paylaş"
                onPress={async () => {
                  try {
                    await Share.share({
                      title: options.find((x) => x[0] === mode)?.[1],
                      message: reportText(filtered),
                    });
                  } catch {
                    confirmAction('Rapor paylaşılamadı.');
                  }
                }}
              />
            </View>
          )}
          {filtered.slice(0, limit).map((r, i) => (
            <Card key={r.label + i}>
              <View style={ui.between}>
                <Text style={[ui.label, { flex: 1 }]}>{r.label}</Text>
                <Text style={ui.label}>{r.value}</Text>
              </View>
              <Text style={ui.muted}>{r.detail}</Text>
            </Card>
          ))}
          {!filtered.length && (
            <Text style={ui.muted}>Bu dönemde kayıt yok.</Text>
          )}
          {filtered.length > limit && (
            <Btn
              label="Daha fazla"
              alt
              onPress={() => setLimit((n) => n + 40)}
            />
          )}
        </>
      )}
    </Page>
  );
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '46%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 90,
    backgroundColor: colors.common.white,
    borderRadius: 12,
    padding: 12,
    ...shadows.card,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.primary[200],
    marginBottom: 6,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.dark[900] },
});
