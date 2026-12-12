/*
 * Web Bluetooth bridge for the Android app.
 * Android's in-app WebView has no navigator.bluetooth, so this file provides the small part of the
 * Web Bluetooth API that parkintoday_app.html uses, backed by native Android BLE
 * (@capacitor-community/bluetooth-le). The page itself is unchanged.
 *
 * Supported: navigator.bluetooth.requestDevice, device.name, device.gatt.connect / disconnect /
 * connected, "gattserverdisconnected" event, getPrimaryService, getCharacteristic, readValue,
 * writeValue, writeValueWithResponse, writeValueWithoutResponse, startNotifications,
 * stopNotifications and the "characteristicvaluechanged" event.
 */
import { BleClient } from '@capacitor-community/bluetooth-le';
import { Capacitor } from '@capacitor/core';

function toDataView(data) {
  if (data instanceof DataView) return data;
  if (ArrayBuffer.isView(data)) return new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new DataView(data);
  throw new TypeError('BLE write: value must be an ArrayBuffer or typed array');
}

class Emitter {
  constructor() { this._l = {}; }
  addEventListener(type, fn) { (this._l[type] = this._l[type] || []).push(fn); }
  removeEventListener(type, fn) { this._l[type] = (this._l[type] || []).filter((f) => f !== fn); }
  _emit(type, ev) { (this._l[type] || []).forEach((fn) => { try { fn(ev); } catch (e) { console.error(e); } }); }
}

class Characteristic extends Emitter {
  constructor(device, service, uuid) {
    super();
    this._device = device; this.service = service; this.uuid = uuid; this.value = null;
  }
  async readValue() {
    const v = await BleClient.read(this._device.id, this.service.uuid, this.uuid);
    this.value = v;
    return v;
  }
  writeValueWithResponse(data) { return BleClient.write(this._device.id, this.service.uuid, this.uuid, toDataView(data)); }
  writeValue(data) { return this.writeValueWithResponse(data); }
  writeValueWithoutResponse(data) {
    return BleClient.writeWithoutResponse(this._device.id, this.service.uuid, this.uuid, toDataView(data));
  }
  async startNotifications() {
    await BleClient.startNotifications(this._device.id, this.service.uuid, this.uuid, (v) => {
      this.value = v;
      this._emit('characteristicvaluechanged', { target: this, currentTarget: this });
    });
    return this;
  }
  async stopNotifications() {
    await BleClient.stopNotifications(this._device.id, this.service.uuid, this.uuid);
    return this;
  }
}

class Service {
  constructor(device, uuid) { this._device = device; this.uuid = uuid; this.device = device; }
  async getCharacteristic(uuid) { return new Characteristic(this._device, this, String(uuid).toLowerCase()); }
}

class Gatt {
  constructor(device) { this.device = device; this.connected = false; }
  async connect() {
    await BleClient.connect(this.device.id, () => {
      this.connected = false;
      this.device._emit('gattserverdisconnected', { target: this.device });
    });
    this.connected = true;
    return this;
  }
  disconnect() {
    BleClient.disconnect(this.device.id).catch(() => {});
  }
  async getPrimaryService(uuid) {
    if (!this.connected) throw new Error('GATT server is disconnected');
    const want = String(uuid).toLowerCase();
    const services = await BleClient.getServices(this.device.id);
    if (!services.some((s) => s.uuid.toLowerCase() === want)) throw new Error('Service not found on this device');
    return new Service(this.device, want);
  }
}

class Device extends Emitter {
  constructor(id, name) { super(); this.id = id; this.name = name; this.gatt = new Gatt(this); }
}

let ready = null;
function init() {
  if (!ready) ready = BleClient.initialize();   // asks for the Bluetooth / location permissions
  return ready;
}

const bluetooth = {
  async getAvailability() { await init(); return BleClient.isEnabled(); },
  async requestDevice(options = {}) {
    await init();
    if (!(await BleClient.isEnabled())) {
      try { await BleClient.requestEnable(); } catch (e) { /* user said no */ }
      if (!(await BleClient.isEnabled())) throw new Error('Bluetooth is off. Turn it on and try again.');
    }
    const filters = options.filters || [];
    const services = [];
    let namePrefix;
    filters.forEach((f) => {
      (f.services || []).forEach((s) => services.push(String(s).toLowerCase()));
      if (f.namePrefix && !namePrefix) namePrefix = f.namePrefix;
    });
    const req = { optionalServices: (options.optionalServices || []).map((s) => String(s).toLowerCase()) };
    // Web Bluetooth filters are OR-ed; the native picker ANDs them, so use the service filter when given.
    if (services.length) req.services = services; else if (namePrefix) req.namePrefix = namePrefix;
    const d = await BleClient.requestDevice(req);
    return new Device(d.deviceId, d.name || 'ParkinToday bot');
  },
};

if (Capacitor.isNativePlatform() && !navigator.bluetooth) {
  Object.defineProperty(navigator, 'bluetooth', { value: bluetooth, configurable: true });
}
