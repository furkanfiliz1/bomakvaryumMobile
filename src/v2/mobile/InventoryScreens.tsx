import React, { useRef, useState } from "react";
import { Text, View } from "react-native";
import { useDataV2, operationId } from "./data";
import { Btn, Card, Choice, Dialog, Field, Page, ui, money } from "./ui";
import { errorMessage, parseNumber, stocksInSection } from "./model";
import {
  destination,
  gradeLabel,
  grades,
  isFryTank,
  resolveSection,
  portion,
  stockLabel,
} from "../utils/partitions";
import { matchesTankSearch, type TankListRow } from "../utils/tankList";
import {
  receive,
  recount,
  distribute,
  setStockPurpose,
  type Output,
} from "../services/stockMovementService";
import { tankService } from "../services/tankService";
import type { TankStock } from "../types/tank";
import type { CartInputs } from "../utils/saleCart";
import { countAlerts } from "../utils/dashboardAlerts";
import { growthForecast } from "../utils/growthForecast";
import { calendarDay } from "../utils/reportPeriod";
import { stockPurpose } from "../utils/stockPurpose";

export type AddToCart = (stock: TankStock, inputs: CartInputs) => void;
type Action = "entry" | "count" | "move" | "sell" | "purpose";
export function StockForm({
  action,
  row,
  stock,
  onClose,
  addToCart,
}: {
  action: Action;
  row: TankListRow;
  stock?: TankStock;
  onClose: () => void;
  addToCart: AddToCart;
}) {
  const data = useDataV2();
  const [fish, setFish] = useState("");
  const [grade, setGrade] = useState(stock?.grade || "Satış");
  const [qty, setQty] = useState(
    action === "count" ? String(stock?.quantity || 0) : "",
  );
  const [kind, setKind] = useState(stock?.estimated ? "estimated" : "exact");
  const [price, setPrice] = useState(String(stock?.estimatedPrice || 0));
  const [loss, setLoss] = useState("0");
  const [target, setTarget] = useState(row.tankId + "|" + row.slot);
  const [purpose, setPurpose] = useState(stockPurpose(stock || {}));
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [moveNote, setMoveNote] = useState("");
  const [colony, setColony] = useState(false);
  const [gift, setGift] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const op = useRef(operationId());
  const pending = useRef(false);
  const targets = data.current.rows
    .filter((r) => r.isActive && r.slot)
    .map((r) => ({
      id: r.tankId + "|" + r.slot,
      name: r.code + " · " + r.roomName,
    }));
  const submit = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const n =
        action === "purpose" || (action === "move" && outputs.length > 0)
          ? 0
          : kind === "unknown" && action === "entry"
            ? 0
            : parseNumber(qty, true);
      if (action === "entry") {
        const f = data.fish.rows.find((x) => x.id === fish);
        if (!f?.id) throw Error("Balık türü seçin.");
        await receive(
          {
            tankId: row.tankId,
            sectionId: row.slot!,
            fishTypeId: f.id,
            fishTypeName: f.name,
            categoryName: f.categoryName || "",
            grade,
            quantity: n,
            estimated: kind === "estimated",
            unknown: kind === "unknown",
            origin: "own",
            purpose: purpose === "breeding" ? "breeding" : "sale",
            colony: purpose === "breeding" && colony,
            unitCost: 0,
            estimatedPrice: parseNumber(price),
          },
          op.current,
        );
      } else if (!stock) throw Error("Stok seçin.");
      else if (action === "purpose")
        await setStockPurpose(stock, purpose, op.current);
      else if (action === "count")
        await recount(
          stock,
          n,
          parseNumber(loss, true),
          kind === "estimated",
          parseNumber(price),
          op.current,
        );
      else if (action === "move")
        await distribute(
          [stock],
          outputs.length
            ? outputs
            : [
                {
                  ...destination(target),
                  grade,
                  quantity: n,
                  estimated: !!stock.estimated,
                },
              ],
          outputs.length ? parseNumber(loss, true) : 0,
          op.current,
          !outputs.length,
          moveNote,
        );
      else
        addToCart(stock, {
          quantity: n,
          gift: parseNumber(gift, true),
          unitPrice: parseNumber(price),
        });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={
        action === "entry"
          ? "Stok ekle"
          : action === "count"
            ? "Sayım / ölüm"
            : action === "move"
              ? "Taşı / boy değiştir"
              : action === "purpose"
                ? "Kullanım amacı"
                : "Sepete ekle"
      }
      onClose={onClose}
      busy={busy}
    >
      <Text style={ui.label}>
        {row.code}
        {stock ? " · " + stock.fishTypeName : ""}
      </Text>
      {action === "entry" && (
        <>
          <Choice
            label="Tür"
            value={fish}
            options={data.fish.rows
              .filter((f) => f.id)
              .map((f) => ({ id: f.id!, name: f.name }))}
            onChange={(v) => {
              setFish(v);
              const f = data.fish.rows.find((x) => x.id === v);
              setPrice(String(f?.gradePrices?.[grade] || 0));
            }}
          />
          <Choice
            label="Kullanım amacı"
            value={purpose}
            options={[
              { id: "sale", name: "Satış" },
              { id: "breeding", name: "Damızlık" },
            ]}
            onChange={(v) => setPurpose(v === "breeding" ? "breeding" : "sale")}
          />
        </>
      )}
      {action === "purpose" && (
        <Choice
          label="Kullanım amacı"
          value={purpose}
          options={[
            { id: "sale", name: "Satış" },
            { id: "breeding", name: "Damızlık" },
          ]}
          onChange={(v) => setPurpose(v === "breeding" ? "breeding" : "sale")}
        />
      )}
      {action === "entry" && purpose === "breeding" && (
        <Choice
          label="Damızlık grubu"
          value={colony ? "colony" : "single"}
          options={[
            { id: "single", name: "Bireysel" },
            { id: "colony", name: "Koloni" },
          ]}
          onChange={(v) => setColony(v === "colony")}
        />
      )}
      {(action === "entry" || action === "move") && (
        <Choice
          label="Boy"
          value={grade}
          options={grades.map((g) => ({ id: g, name: gradeLabel(g) }))}
          onChange={(g) => {
            setGrade(g);
            if (action === "entry")
              setPrice(
                String(
                  data.fish.rows.find((f) => f.id === fish)?.gradePrices?.[g] ||
                    0,
                ),
              );
          }}
        />
      )}
      {action === "move" && (
        <Choice
          label="Hedef bölüm"
          value={target}
          options={targets}
          onChange={setTarget}
        />
      )}
      {(action === "entry" || action === "count") && (
        <Choice
          label="Sayım türü"
          value={kind}
          options={[
            { id: "exact", name: "Net" },
            { id: "estimated", name: "Tahmini" },
            ...(action === "entry"
              ? [{ id: "unknown", name: "Sayılmadı" }]
              : []),
          ]}
          onChange={setKind}
        />
      )}
      {action !== "purpose" && !(action === "entry" && kind === "unknown") && (
        <Field
          label={action === "count" ? "Ölüm öncesi toplam adet" : "Adet"}
          value={qty}
          onChangeText={setQty}
          keyboardType="number-pad"
          editable={!busy}
        />
      )}
      {action === "move" && stock && (
        <>
          <Btn
            label="+ Dağıtım hedefi"
            alt
            onPress={() => {
              try {
                const n = parseNumber(qty, true);
                if (n <= 0) throw Error("Pozitif adet girin.");
                setOutputs((old) => [
                  ...old,
                  {
                    ...destination(target),
                    grade,
                    quantity: n,
                    estimated: !!stock.estimated,
                  },
                ]);
                setQty("");
                setError("");
              } catch (e) {
                setError(errorMessage(e));
              }
            }}
          />
          {outputs.map((o, i) => (
            <View key={i} style={ui.between}>
              <Text style={ui.text}>
                {
                  targets.find((t) => t.id === o.tankId + "|" + o.sectionId)
                    ?.name
                }{" "}
                · {gradeLabel(o.grade)} · {o.quantity}
              </Text>
              <Btn
                label="Kaldır"
                alt
                onPress={() =>
                  setOutputs((old) => old.filter((_, j) => j !== i))
                }
              />
            </View>
          ))}
          {!!outputs.length && (
            <>
              <Text style={ui.muted}>
                Dağıtım: {outputs.reduce((n, o) => n + o.quantity, 0)} /{" "}
                {stock.quantity}. Net stok tamamen dağıtılmalı.
              </Text>
              <Field
                label="Kayıp"
                value={loss}
                onChangeText={setLoss}
                keyboardType="number-pad"
              />
              <Field
                label="Sayım farkı açıklaması"
                value={moveNote}
                onChangeText={setMoveNote}
              />
            </>
          )}
        </>
      )}
      {action === "count" && (
        <Field
          label="Ölüm adedi"
          value={loss}
          onChangeText={setLoss}
          keyboardType="number-pad"
          editable={!busy}
        />
      )}
      {action === "sell" && (
        <Field
          label="Hediye adedi"
          value={gift}
          onChangeText={setGift}
          keyboardType="number-pad"
          editable={!busy}
        />
      )}
      {action !== "move" && action !== "purpose" && (
        <Field
          label={
            action === "sell" ? "Birim satış fiyatı" : "Tahmini birim fiyat"
          }
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          editable={!busy}
        />
      )}
      {error !== "" && <Text style={ui.error}>{error}</Text>}
      <Btn
        label={
          busy ? "İşleniyor…" : action === "sell" ? "Sepete ekle" : "Kaydet"
        }
        onPress={submit}
        disabled={busy || !data.ready || !row.isActive}
      />
    </Dialog>
  );
}
export function TankDetail({
  row,
  onClose,
  addToCart,
  initialEntry = false,
}: {
  row: TankListRow;
  onClose: () => void;
  addToCart: AddToCart;
  initialEntry?: boolean;
}) {
  const { current, pairs, batches, ready } = useDataV2();
  const live = current.rows.find(
    (r) => r.tankId === row.tankId && r.slot === row.slot,
  );
  const tank = current.tanks.find((t) => t.id === row.tankId);
  const stocks =
    tank && row.slot ? stocksInSection(current.stocks, tank, row.slot) : [];
  const [action, setAction] = useState<
    { action: Action; stock?: TankStock } | undefined
  >(initialEntry && ready && row.isActive ? { action: "entry" } : undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inPart = (r: { tankId?: string | null; sectionId?: string }) =>
    r.tankId === row.tankId &&
    !!tank &&
    resolveSection(tank, r.sectionId || "main")?.id === row.slot;
  if (!live || !tank)
    return (
      <Dialog title={row.code} onClose={onClose}>
        <Text style={ui.error}>Bölüm artık güncel planda bulunmuyor.</Text>
      </Dialog>
    );
  if (action)
    return (
      <StockForm
        {...action}
        row={live}
        onClose={() => setAction(undefined)}
        addToCart={addToCart}
      />
    );
  const fry = isFryTank(tank, row.slot);
  return (
    <Dialog title={live.code} onClose={onClose}>
      <Text style={ui.muted}>
        {live.floorName} · {live.roomName} · {live.rackName} · {live.usage}
      </Text>
      <View style={ui.row}>
        <Btn
          label="+ Stok"
          disabled={!ready || !live.isActive}
          onPress={() => setAction({ action: "entry" })}
        />
        <Btn
          label={fry ? "Yavru tankı ✓" : "Yavru tankı yap"}
          alt
          disabled={busy || !ready || !live.isActive}
          onPress={async () => {
            setBusy(true);
            try {
              await tankService.setFryTankPreference(
                row.tankId,
                row.slot!,
                !fry,
              );
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
      {error !== "" && <Text style={ui.error}>{error}</Text>}
      {stocks.map((s) => (
        <Card key={s.id}>
          <View style={ui.between}>
            <Text style={ui.label}>{s.fishTypeName}</Text>
            <Text style={ui.label}>{portion(s)}</Text>
          </View>
          <Text style={ui.muted}>
            {stockLabel(s)} · {money(s.estimatedPrice || 0)}
          </Text>
          <View style={ui.row}>
            <Btn
              alt
              label="Sayım / ölüm"
              onPress={() => setAction({ action: "count", stock: s })}
            />
            <Btn
              alt
              label="Taşı / boy"
              disabled={!!s.unknown || !s.quantity}
              onPress={() => setAction({ action: "move", stock: s })}
            />
            <Btn
              label="Sat"
              disabled={
                !!s.unknown || !s.quantity || stockPurpose(s) === "breeding"
              }
              onPress={() => setAction({ action: "sell", stock: s })}
            />
          </View>
        </Card>
      ))}
      {pairs.rows
        .filter((p) => p.isActive && inPart(p))
        .map((p) => (
          <Card key={p.id}>
            <Text style={ui.label}>
              Çift · {p.maleFishName} / {p.femaleFishName}
            </Text>
            <Text style={ui.muted}>{p.pairCode}</Text>
          </Card>
        ))}
      {batches.rows
        .filter((b) => b.stage !== "closed" && inPart(b))
        .map((b) => (
          <Card key={b.id}>
            <Text style={ui.label}>
              {b.fishTypeName} · {b.stage === "eggs" ? "Yumurta" : "Yavru"}
            </Text>
            <Text style={ui.muted}>
              {b.eggCollectedOn} · {b.quantity ?? "Sayılmadı"}
            </Text>
          </Card>
        ))}
    </Dialog>
  );
}
export function TanksScreen({
  addToCart,
  initialFilter = "all",
  intent: initialIntent,
}: {
  addToCart: AddToCart;
  initialFilter?: "all" | "count" | "grade";
  intent?: "sell" | "entry";
}) {
  const { current, ready, error, movements } = useDataV2();
  const [intent, setIntent] = useState(initialIntent);
  const [query, setQuery] = useState("");
  const [room, setRoom] = useState("");
  const [filter, setFilter] = useState<string>(initialFilter);
  const [selected, setSelected] = useState<TankListRow>();
  const [limit, setLimit] = useState(40);
  const alerts = countAlerts(current.stocks).rows;
  const gradeAlerts = movements
    ? growthForecast(
        current.stocks,
        movements,
        calendarDay(new Date()),
      ).grading.map((g) => g.stock)
    : [];
  const matchesAlert = (
    r: TankListRow,
    s: { tankId?: string; sectionId?: string },
  ) =>
    s.tankId === r.tankId &&
    resolveSection(r, s.sectionId || "main")?.id === r.slot;
  const rows = current.rows.filter(
    (r) =>
      (!intent || (r.isActive && !!r.slot)) &&
      (intent !== "sell" ||
        current.stocks.some(
          (s) =>
            !s.unknown &&
            s.quantity > 0 &&
            stockPurpose(s) !== "breeding" &&
            matchesAlert(r, s),
        )) &&
      (!room || r.roomId === room) &&
      matchesTankSearch(r, query) &&
      (filter === "all" ||
        (filter === "empty" && r.usage === "Boş" && r.isActive) ||
        (filter === "occupied" && r.usage !== "Boş") ||
        (filter === "count" && alerts.some((s) => matchesAlert(r, s))) ||
        (filter === "grade" &&
          gradeAlerts.some((s) =>
            current.stocks.some(
              (stock) => stock.id === s.id && matchesAlert(r, stock),
            ),
          ))),
  );
  return (
    <Page>
      {intent && (
        <Text style={ui.label}>
          {intent === "sell"
            ? "Satış için tank seç"
            : "Stok eklenecek tankı seç"}
        </Text>
      )}
      {intent && (
        <Btn
          label="Tüm tankları göster"
          alt
          onPress={() => setIntent(undefined)}
        />
      )}
      <View style={ui.row}>
        <Text style={ui.label}>{current.summary.physical} tank</Text>
        <Text style={ui.text}>
          {current.summary.sections} bölüm · {current.summary.empty} boş
        </Text>
      </View>
      {!ready && (
        <Text style={ui.muted}>{error || "Yerleşim yükleniyor…"}</Text>
      )}
      {current.summary.missing > 0 && (
        <Text style={ui.error}>
          {current.summary.missing} plandaki tank kaydı bulunamadı.
        </Text>
      )}
      <Field
        label="Tank ara"
        placeholder="D2, YT12…"
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setLimit(40);
        }}
      />
      <Choice
        label="Oda"
        value={room}
        options={[
          { id: "", name: "Tüm odalar" },
          ...current.rooms.map((r) => ({
            id: r.id,
            name: r.floor + " · " + r.name,
          })),
        ]}
        onChange={setRoom}
      />
      <View style={ui.row}>
        {[
          { id: "all", name: "Tümü" },
          { id: "empty", name: "Boş" },
          { id: "occupied", name: "Dolu" },
          { id: "count", name: "Sayım" },
          ...(gradeAlerts.length ? [{ id: "grade", name: "Boylama" }] : []),
        ].map((f) => (
          <Btn
            key={f.id}
            label={f.name}
            alt={filter !== f.id}
            onPress={() => {
              setFilter(f.id);
              setLimit(40);
            }}
          />
        ))}
      </View>
      {rows.slice(0, limit).map((r) => (
        <Card key={r.id}>
          <View style={ui.between}>
            <View>
              <Text style={ui.label}>{r.code}</Text>
              <Text style={ui.muted}>
                {r.roomName} · {r.usage}
              </Text>
            </View>
            <Btn
              label={intent === "entry" ? "Stok ekle" : "Aç"}
              alt
              onPress={() => setSelected(r)}
            />
          </View>
        </Card>
      ))}
      {ready && !rows.length && (
        <Text style={ui.muted}>Bu filtrede bölüm yok.</Text>
      )}
      {filter === "all" && !query && !room && current.rooms.length > 0 && (
        <Card>
          <Text style={ui.label}>Oda bazlı kullanım</Text>
          {current.rooms.map((r) => (
            <View key={r.id} style={ui.between}>
              <Text style={ui.text}>{r.name}</Text>
              <Text style={ui.muted}>
                {r.physical} tank · {r.empty} boş · {r.partial} kısmi
              </Text>
            </View>
          ))}
        </Card>
      )}
      {rows.length > limit && (
        <Btn label="Daha fazla" alt onPress={() => setLimit((n) => n + 40)} />
      )}
      {selected && (
        <TankDetail
          row={selected}
          initialEntry={intent === "entry"}
          onClose={() => setSelected(undefined)}
          addToCart={addToCart}
        />
      )}
    </Page>
  );
}
