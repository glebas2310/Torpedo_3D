import { byId } from "../domain/seats";
export interface Booking {
  id: string;
  seats: string[];
  total: number;
  time: number;
}
let connection: Promise<IDBDatabase> | undefined;
function db() {
  return (connection ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("torpedo-demo-v1", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("seats");
      req.result.createObjectStore("orders", { keyPath: "id" });
    };
    req.onerror = () => {
      connection = undefined;
      reject(req.error);
    };
    req.onsuccess = () => {
      const database = req.result;
      database.onversionchange = () => {
        database.close();
        connection = undefined;
      };
      resolve(database);
    };
  }));
}
export async function orders(): Promise<Booking[]> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const req = database.transaction("orders").objectStore("orders").getAll();
    req.onsuccess = () =>
      resolve(req.result.sort((a: Booking, b: Booking) => b.time - a.time));
    req.onerror = () => reject(req.error);
  });
}
export async function reserve(ids: string[]): Promise<Booking> {
  const places = [...new Set(ids)].map((id) => byId.get(id));
  if (!places.length || places.some((p) => p?.status !== "free"))
    throw Error("Место недоступно");
  const booking: Booking = {
    id: crypto.randomUUID(),
    seats: places.map((p) => p!.id),
    total: places.reduce((sum, p) => sum + p!.price, 0),
    time: Date.now(),
  };
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["seats", "orders"], "readwrite");
    tx.oncomplete = () => resolve(booking);
    tx.onabort = () =>
      reject(
        Error(
          tx.error?.name === "ConstraintError"
            ? "Место уже забронировали в другой вкладке"
            : "Не удалось сохранить бронь",
        ),
      );
    for (const id of booking.seats) tx.objectStore("seats").add(booking.id, id);
    tx.objectStore("orders").add(booking);
  });
}
export async function cancel(id: string): Promise<void> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["seats", "orders"], "readwrite");
    const store = tx.objectStore("orders"),
      req = store.get(id);
    req.onsuccess = () => {
      const booking: Booking | undefined = req.result;
      for (const seat of booking?.seats ?? [])
        tx.objectStore("seats").delete(seat);
      store.delete(id);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
