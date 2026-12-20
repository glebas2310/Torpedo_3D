import "./style.css";
import {
  byId,
  bySection,
  seats,
  sections,
  SEATED_EYE_HEIGHT,
  pad,
  idFor,
  type Seat,
} from "../domain/seats";
import { orders, reserve, cancel, type Booking } from "../storage/booking";
import type { Viewer } from "../three/scene";
import type { Mode } from "../three/camera";
import type { CrowdMode } from "../three/crowd";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const stand = el<HTMLSelectElement>("stand"),
  sector = el<HTMLSelectElement>("sector"),
  row = el<HTMLSelectElement>("row");
const search = el<HTMLInputElement>("search"),
  dialog = el<HTMLDialogElement>("dialog");
const chosen = new Set<string>();
let active: Seat | undefined,
  viewer: Viewer | undefined,
  history: Booking[] = [],
  booked = new Set<string>(),
  busy = false;
let mode: Mode = "overview",
  evening = false,
  section: number | null = null,
  selectedRow = 1;
const number = new Intl.NumberFormat("ru-RU");
const money = (n: number) => number.format(n) + " ₽";
let crowdMode: CrowdMode = "booked";
let lastCrowdMode: Exclude<CrowdMode, "empty"> = "booked";
let playing = true;
function renderCrowd() {
  const visible = crowdMode !== "empty";
  const full = crowdMode === "full";
  const count = full ? seats.length : visible ? booked.size : 0;
  el("crowdToggle").textContent = visible
    ? "Скрыть зрителей"
    : "Показать зрителей";
  el("crowdToggle").setAttribute("aria-pressed", String(visible));
  el("soldOut").setAttribute("aria-pressed", String(full));
  el("crowdCount").textContent =
    "Зрителей на трибунах: " + number.format(count);
  el("soldOut").classList.toggle("preview-active", full);
  viewer?.setCrowd(crowdMode, booked);
}
el("crowdToggle").onclick = () => {
  if (crowdMode === "empty") crowdMode = lastCrowdMode;
  else {
    lastCrowdMode = crowdMode;
    crowdMode = "empty";
  }
  renderCrowd();
};
el("soldOut").onclick = () => {
  crowdMode = crowdMode === "full" ? "booked" : "full";
  lastCrowdMode = crowdMode;
  renderCrowd();
};
el("matchPause").onclick = () => {
  playing = !playing;
  viewer?.playMatch(playing);
  const label = playing ? "Приостановить матч" : "Продолжить матч";
  el("matchPause").textContent = playing ? "Ⅱ" : "▶";
  el("matchPause").setAttribute("aria-label", label);
  el("matchPause").title = label;
};
function renderScore(time: number, score: readonly number[]) {
  el("score").textContent = score.join(" : ");
  el("matchTime").textContent =
    pad(Math.floor(time / 60)) + ":" + pad(time % 60);
}
const paths: Record<string, string> = {
  back: "M20 12H4m7-7-7 7 7 7",
  pitch: "M2 5h20v14H2z M12 5v14 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  ticket: "M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z M15 7v2m0 2v2m0 2v2",
  info: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 11v6 M12 7v.1",
  pin: "M12 22s8-8 8-14a8 8 0 1 0-16 0c0 6 8 14 8 14z M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  sun: "M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z",
  orbit: "M2 15c0 5 21-1 20-6S1 11 2 15z M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  layers: "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5",
  search: "M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0 M15 15l6 6",
  enter: "M20 5v9H4m5-5-5 5 5 5",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0",
};
document
  .querySelectorAll<HTMLElement>("[data-icon]")
  .forEach(
    (i) =>
      (i.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
        paths[i.dataset.icon!] +
        '"/></svg>'),
  );
for (const name of new Set(sections.map((s) => s.stand)))
  stand.add(new Option(name, name));
function status(s: Seat) {
  return booked.has(s.id) ? "occupied" : s.status;
}
const statusWords = {
  free: "Свободно",
  occupied: "Занято",
  blocked: "Недоступно",
};
const sectorSeats = () => (section ? bySection.get(section)! : seats);
function say(text: string) {
  el("message").textContent = text;
}
function stateMode(next: Mode, s?: Seat) {
  mode = next;
  document.querySelector("aside")!.classList.toggle("preview", next === "seat");
  el("returnSector").hidden = next !== "seat";
  if (next === "seat" && s)
    el("returnSector").querySelector("span")!.textContent =
      "Сектор " +
      pad(s.sector) +
      "  ·  Ряд " +
      s.row +
      "  ·  Место " +
      s.number;
  el("view").hidden = !active || next === "seat";
  el("scene").dataset.mode = next;
  viewer?.rig.goto(next, s);
  viewer?.colors(next === "sector" ? section : null, chosen, booked);
  const label =
    next === "board"
      ? "Вернуться с табло"
      : "Торпедо — Родина · Показать табло";
  el("board").title = label;
  el("board").setAttribute("aria-label", label);
  for (const id of ["overview", "bird", "board", "field"])
    el(id).setAttribute("aria-pressed", String(next === id));
  el("sceneCaption").textContent =
    next === "board"
      ? "Южная трибуна · Нажмите на счёт для возврата"
      : next === "field"
        ? "Камера следит за мячом · Колесо мыши меняет масштаб"
        : next === "seat" && s
          ? "Перетащите, чтобы осмотреться"
          : next === "sector"
            ? "Выберите кресло на трибуне или в списке ряда"
            : "Вращайте стадион и нажмите на сектор";
}
function render() {
  const filtered = sections.filter(
    (s) => !stand.value || s.stand === stand.value,
  );
  const freeIn = (n: number) =>
    bySection
      .get(n)!
      .reduce((count, s) => count + Number(status(s) === "free"), 0);
  sector.replaceChildren(
    new Option("Все сектора", ""),
    ...filtered.map(
      (s) =>
        new Option(
          pad(s.number) + " · " + freeIn(s.number) + " своб.",
          String(s.number),
        ),
    ),
  );
  sector.value = section ? String(section) : "";
  const group = sectorSeats();
  el("rowPicker").hidden = el("filters").hidden = el("all").hidden = !section;

  if (section) {
    const rows = [...new Set(group.map((s) => s.row))];
    row.replaceChildren(...rows.map((r) => new Option(String(r), String(r))));
    row.value = String(selectedRow);
    el("chairs").innerHTML = group
      .filter((s) => s.row === selectedRow)
      .map((s) => {
        const st = chosen.has(s.id) ? "selected" : status(s);
        return (
          '<button class="chair ' +
          st +
          '" data-place="' +
          s.id +
          '" aria-label="Место ' +
          s.number +
          " · " +
          (st === "selected" ? "выбрано" : statusWords[status(s)]) +
          '" aria-pressed="' +
          chosen.has(s.id) +
          '">' +
          s.number +
          "</button>"
        );
      })
      .join("");
  }
  const free = group.filter(
    (s) => (!stand.value || stand.value === s.stand) && status(s) === "free",
  ).length;
  el("available").textContent =
    number.format(free) + " свободных мест" + (section ? " в секторе" : "");
  el("details").innerHTML = active
    ? '<div class="overline">' +
      active.stand.toUpperCase() +
      " ТРИБУНА · " +
      statusWords[status(active)].toUpperCase() +
      "</div><h3>Сектор " +
      pad(active.sector) +
      " · Ряд " +
      active.row +
      " · Место " +
      active.number +
      '</h3><div class="metrics"><div><small>До центра</small><b>' +
      Math.round(active.distance) +
      " м</b></div><div><small>Высота глаз</small><b>" +
      (active.y + SEATED_EYE_HEIGHT).toFixed(1) +
      " м</b></div><div><small>Демо-цена</small><b>" +
      money(active.price) +
      "</b></div></div>"
    : "";
  if (!section) {
    el("details").innerHTML = '<div class="label">Сектора по трибунам</div>';
    for (const name of new Set(filtered.map((s) => s.stand))) {
      const items = filtered.filter((s) => s.stand === name);
      const block = document.createElement("section");
      block.className = "stand";
      const angle = { Западная: 0, Северная: 90, Восточная: 180, Южная: 270 }[
        name
      ];
      block.innerHTML = `<h3><svg aria-hidden="true" viewBox="0 0 36 36"><g transform="rotate(${angle} 18 18)"><rect x="4" y="6" width="28" height="24" rx="11" fill="none" stroke="#52555d" stroke-width="4"/><path d="M10 7Q12 6 15 6H21Q24 6 26 7" fill="none" stroke="#ffcb32" stroke-width="4"/></g></svg>${name}<small>${number.format(items.reduce((sum, s) => sum + freeIn(s.number), 0))} своб.</small></h3><div class="sectors"></div>`;
      for (const item of items) {
        const button = document.createElement("button");
        button.textContent = pad(item.number);
        button.title =
          "Сектор " +
          button.textContent +
          " · " +
          freeIn(item.number) +
          " свободно";
        button.setAttribute("aria-label", button.title);
        button.onclick = () => {
          stand.value = name;
          selectSection(item.number);
          const panel = document.querySelector("aside")!;
          panel.scrollTop = 0;
          if (matchMedia("(max-width:800px)").matches)
            panel.scrollIntoView({ block: "start" });
        };
        block.lastElementChild!.append(button);
      }
      el("details").append(block);
    }
  }
  el("view").hidden = !active || mode === "seat";
  el("compareCrowds").hidden = !active;
  el<HTMLButtonElement>("compareCrowds").disabled = !viewer;
  el<HTMLButtonElement>("view").disabled = !viewer;
  if (chosen.size) {
    const places = Array.from(chosen, (id) => byId.get(id)!);
    el("cart").innerHTML =
      "<h3>Выбрано · " +
      places.length +
      "</h3>" +
      places
        .map(
          (s) =>
            '<div class="cart-line"><button data-revisit="' +
            s.id +
            '">' +
            s.id +
            "</button><span>" +
            money(s.price) +
            '</span><button class="remove" data-remove="' +
            s.id +
            '" aria-label="Убрать ' +
            s.id +
            '">×</button></div>',
        )
        .join("") +
      '<div class="cart-buttons">' +
      (chosen.size > 1
        ? '<button class="wide" id="compare">Сравнить виды</button>'
        : "") +
      '<button class="wide cta" id="book" ' +
      (busy ? "disabled" : "") +
      ">Забронировать · " +
      money(places.reduce((a, s) => a + s.price, 0)) +
      "</button></div>";
  } else el("cart").replaceChildren();
  el("orderCount").textContent = String(history.length);
  el("history").setAttribute("aria-label", "Мои брони · " + history.length);
  viewer?.colors(mode === "sector" ? section : null, chosen, booked);
}
function inspect(s: Seat, add: boolean) {
  active = s;
  section = s.sector;
  stand.value = s.stand;
  selectedRow = s.row;
  search.value = s.id;
  if (add && status(s) === "free") chosen.add(s.id);
  say(
    status(s) === "free"
      ? ""
      : statusWords[status(s)] + ". Можно посмотреть вид с этого места.",
  );
  render();
  stateMode("seat", s);
  if (matchMedia("(max-width:800px)").matches)
    el("scene").scrollIntoView({ block: "center", behavior: "smooth" });
}
function selectSection(value: number | null) {
  section = value;
  selectedRow = 1;
  active = undefined;
  say("");
  render();
  if (value) {
    const middle = bySection.get(value)!.filter((s) => s.row === 9);
    stateMode("sector", middle[Math.floor(middle.length / 2)]);
  } else stateMode("overview");
}
stand.onchange = () =>
  selectSection(
    stand.value ? sections.find((s) => s.stand === stand.value)!.number : null,
  );
el("all").onclick = () => {
  stand.value = "";
  selectSection(null);
};
el("returnSector").onclick = () => {
  if (active) stateMode("sector", active);
};
sector.onchange = () => {
  if (!sector.value) stand.value = "";
  selectSection(Number(sector.value) || null);
};
row.onchange = () => {
  selectedRow = Number(row.value);
  active = undefined;
  render();
  const places = sectorSeats().filter((s) => s.row === selectedRow);
  stateMode("sector", places[Math.floor(places.length / 2)]);
};
el("find").onsubmit = (e) => {
  e.preventDefault();
  const parts = search.value.trim().match(/\d+/g);
  const found =
    parts?.length === 3
      ? byId.get(idFor(+parts[0], +parts[1], +parts[2]))
      : undefined;
  if (found) inspect(found, true);
  else say("Место не найдено. Введите сектор, ряд и место, например 01-03-12.");
};
el("chairs").onclick = (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-place]")
    ?.dataset.place;
  if (id) inspect(byId.get(id)!, true);
};
el("view").onclick = () => {
  if (active) inspect(active, false);
};
el("overview").onclick = () => {
  stand.value = "";
  selectSection(null);
};
let previousMode: Mode = "overview";
let previousSeat: Seat | undefined;
el("board").onclick = () => {
  if (mode === "board") {
    stateMode(previousMode, previousSeat);
  } else {
    previousMode = mode;
    previousSeat = viewer?.rig.seat ?? active;
    stateMode("board");
  }
};
el("field").onclick = () => stateMode("field");
el("bird").onclick = () => stateMode("bird");
el("plus").onclick = () => viewer?.rig.zoom(0.83);
el("minus").onclick = () => viewer?.rig.zoom(1.2);
for (const id of ["day", "night"])
  el(id).onclick = () => {
    evening = id === "night";
    viewer?.lighting(evening);
    el("day").setAttribute("aria-pressed", String(!evening));
    el("night").setAttribute("aria-pressed", String(evening));
  };
function modal(title: string, body: string) {
  el("modalTitle").textContent = title;
  el("modalBody").innerHTML = body;
  if (!dialog.open) dialog.showModal();
}
el("close").onclick = () => dialog.close();
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
el("info").onclick = () =>
  modal(
    "О стадионе",
    `<div class="info">
      <p>Стадион «Торпедо», Владимир. Поле 105 × 68 м.</p>
      <p>${number.format(seats.length)} модельных кресел. Рассадка приблизительная, бронирование демонстрационное.</p>
    </div>`,
  );
el("compareCrowds").onclick = () => {
  const seat = active;
  if (!seat || !viewer) return;
  modal("Обзор с места " + seat.id, '<div class="compare-grid"></div>');
  const grid = el("modalBody").querySelector(".compare-grid")!;
  const scenarios = [
    ["empty", "Пустые трибуны"],
    ["booked", "Текущие брони"],
    ["full", "Солдаут"],
  ] as const;
  for (const [mode, label] of scenarios) {
    const card = document.createElement("article");
    const title = document.createElement("h3");
    title.textContent = label;
    const image = viewer.thumbnail(seat, mode);
    image.setAttribute("aria-label", label);
    card.append(image, title);
    grid.append(card);
  }
};
function compare() {
  if (!viewer) return;
  const audience =
    crowdMode === "full"
      ? "Солдаут"
      : crowdMode === "empty"
        ? "Пустые трибуны"
        : "Текущие брони";
  modal(
    "Сравнение видов",
    '<p class="comparison-mode">' +
      audience +
      '</p><div class="compare-grid"></div>',
  );
  const grid = el("modalBody").querySelector(".compare-grid")!;
  for (const id of chosen) {
    const s = byId.get(id)!,
      card = document.createElement("article");
    card.innerHTML =
      "<h3>" +
      s.id +
      "</h3><p>" +
      Math.round(s.distance) +
      " м до центра · оценка " +
      s.quality +
      '/100</p><button class="wide" data-from="' +
      id +
      '">Открыть вид</button>';
    card.prepend(viewer.thumbnail(s));
    grid.append(card);
  }
  grid.insertAdjacentHTML(
    "afterend",
    '<p class="availability">Оценка учитывает близость к средней линии, дистанцию и высоту глаз.</p>',
  );
}
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("torpedo-bookings")
    : null;
async function refresh() {
  history = await orders();
  booked = new Set(history.flatMap((b) => b.seats));
  for (const id of booked) chosen.delete(id);
  renderCrowd();
  render();
}
function showHistory() {
  modal(
    "Мои брони",
    history.length
      ? history
          .map(
            (b) =>
              '<article class="order"><small>Демо-бронь № ' +
              b.id.slice(0, 8) +
              "</small><p>" +
              b.seats.join(" · ") +
              '</p><div class="cart-line"><b>' +
              money(b.total) +
              '</b><button data-cancel="' +
              b.id +
              '">Отменить бронь</button></div></article>',
          )
          .join("")
      : '<p class="empty">Сохранённых броней в этом браузере пока нет.</p>',
  );
}
channel?.addEventListener("message", () =>
  refresh()
    .then(() => {
      if (dialog.open && el("modalTitle").textContent === "Мои брони")
        showHistory();
    })
    .catch(() => say("Не удалось обновить доступность.")),
);
el("history").onclick = () =>
  refresh()
    .then(showHistory)
    .catch(() => say("Хранилище браузера недоступно."));
el("modalBody").onclick = async (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  if (b.dataset.from) {
    dialog.close();
    inspect(byId.get(b.dataset.from)!, false);
  }
  if (b.dataset.cancel) {
    try {
      await cancel(b.dataset.cancel);
      await refresh();
      channel?.postMessage("changed");
      showHistory();
    } catch {
      say("Не удалось отменить бронь.");
    }
  }
};
el("cart").onclick = async (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  if (b.dataset.remove) {
    chosen.delete(b.dataset.remove);
    render();
    return;
  }
  if (b.dataset.revisit) {
    inspect(byId.get(b.dataset.revisit)!, false);
    return;
  }
  if (b.id === "compare") {
    compare();
    return;
  }
  if (b.id !== "book" || busy) return;
  busy = true;
  render();
  try {
    const saved = await reserve([...chosen]);
    await refresh();
    channel?.postMessage("changed");
    say("Бронь № " + saved.id.slice(0, 8) + " сохранена в этом браузере.");
    showHistory();
  } catch (err) {
    say(err instanceof Error ? err.message : "Не удалось сохранить бронь.");
    await refresh().catch(() => {});
  } finally {
    busy = false;
    render();
  }
};
render();
void refresh().catch(() =>
  say("Для сохранения брони разрешите локальное хранилище."),
);
async function loadViewer() {
  try {
    const { mount } = await import("../three/scene");
    viewer = mount(
      el("scene"),
      (s) => inspect(s, true),
      (n) => {
        stand.value = sections[n - 1].stand;
        selectSection(n);
      },
      renderScore,
    );
    viewer.playMatch(playing);
    renderCrowd();
    el("loading").remove();
    viewer.lighting(evening);
    render();
    if (mode !== "overview") stateMode(mode, active ?? sectorSeats()[0]);
  } catch (error) {
    console.error(error);
    el("loading").textContent =
      "Для 3D-модели нужен WebGL 2. Включите аппаратное ускорение и обновите страницу.";
  }
}
void loadViewer();
