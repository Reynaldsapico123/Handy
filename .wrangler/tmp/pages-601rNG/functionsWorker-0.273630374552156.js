var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../node_modules/unenv/dist/runtime/_internal/utils.mjs
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");

// ../node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// ../node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// ../node_modules/unenv/dist/runtime/node/console.mjs
import { Writable } from "node:stream";

// ../node_modules/unenv/dist/runtime/mock/noop.mjs
var noop_default = Object.assign(() => {
}, { __unenv__: true });

// ../node_modules/unenv/dist/runtime/node/console.mjs
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;

// ../node_modules/@cloudflare/unenv-preset/dist/runtime/node/console.mjs
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;

// ../node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-console
globalThis.console = console_default;

// ../node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// ../node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// ../node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};

// ../node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count3, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};

// ../node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs
var NODE_VERSION = "22.14.0";

// ../node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};

// ../node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert: assert2,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// ../node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// api/billing/checkout.js
var UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse, "jsonResponse");
function isHttpsOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin, "isHttpsOrigin");
function isPositiveInteger(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
}
__name(isPositiveInteger, "isPositiveInteger");
function isTestModeValid(env2) {
  return env2.LEMONSQUEEZY_TEST_MODE === void 0 || env2.LEMONSQUEEZY_TEST_MODE === "true" || env2.LEMONSQUEEZY_TEST_MODE === "false";
}
__name(isTestModeValid, "isTestModeValid");
function isBillingConfigured(env2) {
  return Boolean(
    env2.SUPABASE_URL && isHttpsOrigin(env2.SUPABASE_URL) && env2.SUPABASE_ANON_KEY && env2.SUPABASE_SERVICE_ROLE_KEY && env2.LEMONSQUEEZY_API_KEY && env2.LEMONSQUEEZY_WEBHOOK_SECRET && isPositiveInteger(env2.LEMONSQUEEZY_STORE_ID) && isPositiveInteger(env2.LEMONSQUEEZY_YEARLY_VARIANT_ID) && isHttpsOrigin(env2.BILLING_SITE_URL) && isTestModeValid(env2)
  );
}
__name(isBillingConfigured, "isBillingConfigured");
function isTrustedCheckoutUrl(value, env2) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const customHost = env2.LEMONSQUEEZY_CHECKOUT_HOST?.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && (hostname === "lemonsqueezy.com" || hostname.endsWith(".lemonsqueezy.com") || customHost && hostname === customHost);
  } catch {
    return false;
  }
}
__name(isTrustedCheckoutUrl, "isTrustedCheckoutUrl");
async function onRequestPost({ request, env: env2 }) {
  if (!isBillingConfigured(env2)) {
    return jsonResponse({ error: "Premium checkout is not configured for this site yet." }, 503);
  }
  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse({ error: "Sign in to your Handy account before starting checkout." }, 401);
  }
  let requestData;
  try {
    const requestText = await request.text();
    if (requestText.length > 1024) {
      return jsonResponse({ error: "Checkout request is too large." }, 413);
    }
    requestData = JSON.parse(requestText);
  } catch {
    return jsonResponse({ error: "Checkout request must be valid JSON." }, 400);
  }
  if (!requestData || requestData.plan !== "yearly") {
    return jsonResponse({ error: "The requested Premium plan is not available." }, 400);
  }
  const supabaseUrl = env2.SUPABASE_URL.replace(/\/+$/, "");
  const accessToken = tokenMatch[1];
  let authResponse;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      }
    });
  } catch (error3) {
    console.error("Could not verify the Handy account for checkout.", error3);
    return jsonResponse({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authResponse.ok) {
    return jsonResponse({ error: "Your sign-in has expired. Sign in again to continue." }, 401);
  }
  let authUser;
  try {
    authUser = await authResponse.json();
  } catch {
    return jsonResponse({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authUser || typeof authUser.id !== "string" || !UUID_PATTERN.test(authUser.id)) {
    return jsonResponse({ error: "Handy could not verify your account. Please sign in again." }, 401);
  }
  let profileResponse;
  try {
    const profileUrl = new URL(`${supabaseUrl}/rest/v1/handy_profiles`);
    profileUrl.searchParams.set("select", "is_premium");
    profileUrl.searchParams.set("id", `eq.${authUser.id}`);
    profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      }
    });
  } catch (error3) {
    console.error("Could not load the Handy profile for checkout.", error3);
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!profileResponse.ok) {
    console.error("Handy profile lookup failed during checkout.", profileResponse.status);
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  let profiles;
  try {
    profiles = await profileResponse.json();
  } catch {
    return jsonResponse({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!Array.isArray(profiles) || !profiles[0]) {
    return jsonResponse({ error: "Your Handy profile is not ready for checkout yet." }, 409);
  }
  if (profiles[0].is_premium === true) {
    return jsonResponse({ error: "Handy Premium is already active on your account." }, 409);
  }
  const checkoutPayload = {
    data: {
      type: "checkouts",
      attributes: {
        product_options: {
          redirect_url: `${new URL(env2.BILLING_SITE_URL).origin}/?billing=return`
        },
        checkout_data: {
          email: typeof authUser.email === "string" ? authUser.email : void 0,
          custom: { user_id: authUser.id }
        },
        test_mode: env2.LEMONSQUEEZY_TEST_MODE === "true"
      },
      relationships: {
        store: {
          data: { type: "stores", id: env2.LEMONSQUEEZY_STORE_ID }
        },
        variant: {
          data: { type: "variants", id: env2.LEMONSQUEEZY_YEARLY_VARIANT_ID }
        }
      }
    }
  };
  let checkoutResponse;
  try {
    checkoutResponse = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
      method: "POST",
      headers: {
        Accept: "application/vnd.api+json",
        "Content-Type": "application/vnd.api+json",
        Authorization: `Bearer ${env2.LEMONSQUEEZY_API_KEY}`
      },
      body: JSON.stringify(checkoutPayload)
    });
  } catch (error3) {
    console.error("Lemon Squeezy checkout creation failed.", error3);
    return jsonResponse({ error: "Secure checkout could not be started. Please try again." }, 502);
  }
  if (!checkoutResponse.ok) {
    console.error("Lemon Squeezy rejected checkout creation.", checkoutResponse.status);
    return jsonResponse({ error: "Secure checkout could not be started. Please try again." }, 502);
  }
  let checkout;
  try {
    checkout = await checkoutResponse.json();
  } catch {
    return jsonResponse({ error: "Secure checkout returned an invalid response. Please try again." }, 502);
  }
  const checkoutUrl = checkout?.data?.attributes?.url;
  if (typeof checkoutUrl !== "string" || !isTrustedCheckoutUrl(checkoutUrl, env2)) {
    console.error("Lemon Squeezy returned an untrusted checkout URL.");
    return jsonResponse({ error: "Secure checkout returned an invalid destination." }, 502);
  }
  return jsonResponse({ checkoutUrl });
}
__name(onRequestPost, "onRequestPost");

// api/billing/gumroad-checkout.js
var UUID_PATTERN2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function jsonResponse2(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse2, "jsonResponse");
function isHttpsOrigin2(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin2, "isHttpsOrigin");
function isGumroadProductUrl(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && (hostname === "gumroad.com" || hostname.endsWith(".gumroad.com")) && /^\/l\/[A-Za-z0-9_-]{1,255}$/.test(url.pathname) && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isGumroadProductUrl, "isGumroadProductUrl");
function isProductId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(value);
}
__name(isProductId, "isProductId");
function isGumroadConfigured(env2) {
  return Boolean(
    env2.SUPABASE_URL && isHttpsOrigin2(env2.SUPABASE_URL) && env2.SUPABASE_ANON_KEY && env2.SUPABASE_SERVICE_ROLE_KEY && env2.GUMROAD_ACCESS_TOKEN && isProductId(env2.GUMROAD_PRODUCT_ID) && isGumroadProductUrl(env2.GUMROAD_PRODUCT_URL)
  );
}
__name(isGumroadConfigured, "isGumroadConfigured");
function isEmailVerified(authUser) {
  return typeof authUser?.email_confirmed_at === "string" || typeof authUser?.confirmed_at === "string";
}
__name(isEmailVerified, "isEmailVerified");
async function onRequestPost2({ request, env: env2 }) {
  if (!isGumroadConfigured(env2)) {
    return jsonResponse2({ error: "Premium checkout is not configured for this site yet." }, 503);
  }
  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse2({ error: "Sign in to your Handy account before starting checkout." }, 401);
  }
  let requestData;
  try {
    const requestText = await request.text();
    if (requestText.length > 1024) {
      return jsonResponse2({ error: "Checkout request is too large." }, 413);
    }
    requestData = JSON.parse(requestText);
  } catch {
    return jsonResponse2({ error: "Checkout request must be valid JSON." }, 400);
  }
  if (!requestData || requestData.plan !== "monthly") {
    return jsonResponse2({ error: "The requested Premium plan is not available." }, 400);
  }
  const supabaseUrl = env2.SUPABASE_URL.replace(/\/+$/, "");
  const accessToken = tokenMatch[1];
  let authResponse;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      signal: AbortSignal.timeout(4e3)
    });
  } catch (error3) {
    console.error("Could not verify the Handy account for Gumroad checkout.", error3);
    return jsonResponse2({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authResponse.ok) {
    return jsonResponse2({ error: "Your sign-in has expired. Sign in again to continue." }, 401);
  }
  let authUser;
  try {
    authUser = await authResponse.json();
  } catch {
    return jsonResponse2({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authUser || typeof authUser.id !== "string" || !UUID_PATTERN2.test(authUser.id)) {
    return jsonResponse2({ error: "Handy could not verify your account. Please sign in again." }, 401);
  }
  if (!isEmailVerified(authUser) || typeof authUser.email !== "string" || !authUser.email.includes("@")) {
    return jsonResponse2({
      error: "Verify your Handy account email before starting a Premium membership."
    }, 403);
  }
  let profileResponse;
  try {
    const profileUrl = new URL(`${supabaseUrl}/rest/v1/handy_profiles`);
    profileUrl.searchParams.set("select", "is_premium");
    profileUrl.searchParams.set("id", `eq.${authUser.id}`);
    profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      signal: AbortSignal.timeout(4e3)
    });
  } catch (error3) {
    console.error("Could not load the Handy profile for Gumroad checkout.", error3);
    return jsonResponse2({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!profileResponse.ok) {
    console.error("Handy profile lookup failed during Gumroad checkout.", profileResponse.status);
    return jsonResponse2({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  let profiles;
  try {
    profiles = await profileResponse.json();
  } catch {
    return jsonResponse2({ error: "Handy could not check your Premium status. Please try again." }, 502);
  }
  if (!Array.isArray(profiles) || !profiles[0]) {
    return jsonResponse2({ error: "Your Handy profile is not ready for checkout yet." }, 409);
  }
  if (profiles[0].is_premium === true) {
    return jsonResponse2({ error: "Handy Premium is already active on your account." }, 409);
  }
  return jsonResponse2({ checkoutUrl: env2.GUMROAD_PRODUCT_URL });
}
__name(onRequestPost2, "onRequestPost");

// api/billing/gumroad-entitlement.js
var UUID_PATTERN3 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var SUBSCRIPTION_STATUSES = /* @__PURE__ */ new Set([
  "alive",
  "payment_method_update_required",
  "pending_cancellation",
  "pending_failure",
  "failed_payment",
  "fixed_subscription_period_ended",
  "cancelled"
]);
var RECURRENCES = /* @__PURE__ */ new Set([
  "monthly",
  "quarterly",
  "biannually",
  "yearly",
  "every_two_years"
]);
function jsonResponse3(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse3, "jsonResponse");
function isHttpsOrigin3(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin3, "isHttpsOrigin");
function isGumroadProductUrl2(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && (hostname === "gumroad.com" || hostname.endsWith(".gumroad.com")) && /^\/l\/[A-Za-z0-9_-]{1,255}$/.test(url.pathname) && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isGumroadProductUrl2, "isGumroadProductUrl");
function isProductId2(value) {
  return typeof value === "string" && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(value);
}
__name(isProductId2, "isProductId");
function isGumroadConfigured2(env2) {
  return Boolean(
    env2.SUPABASE_URL && isHttpsOrigin3(env2.SUPABASE_URL) && env2.SUPABASE_ANON_KEY && env2.SUPABASE_SERVICE_ROLE_KEY && env2.GUMROAD_ACCESS_TOKEN && isProductId2(env2.GUMROAD_PRODUCT_ID) && isGumroadProductUrl2(env2.GUMROAD_PRODUCT_URL)
  );
}
__name(isGumroadConfigured2, "isGumroadConfigured");
function isEmailVerified2(authUser) {
  return typeof authUser?.email_confirmed_at === "string" || typeof authUser?.confirmed_at === "string";
}
__name(isEmailVerified2, "isEmailVerified");
function parseTimestamp(value, field) {
  if (value === null || value === void 0 || value === "") return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Gumroad returned an invalid ${field} timestamp.`);
  }
  return new Date(value).toISOString();
}
__name(parseTimestamp, "parseTimestamp");
function normalizeSubscription(subscriber, productId, email) {
  if (!subscriber || subscriber.product_id !== productId || typeof subscriber.email !== "string" || subscriber.email.trim().toLowerCase() !== email) {
    return null;
  }
  if (typeof subscriber.id !== "string" || !subscriber.id.trim() || subscriber.id.length > 255 || typeof subscriber.status !== "string" || !SUBSCRIPTION_STATUSES.has(subscriber.status) || typeof subscriber.recurrence !== "string" || !RECURRENCES.has(subscriber.recurrence)) {
    throw new Error("Gumroad returned an invalid subscription record.");
  }
  return {
    id: subscriber.id,
    status: subscriber.status,
    recurrence: subscriber.recurrence,
    cancelled_at: parseTimestamp(subscriber.cancelled_at, "cancelled_at"),
    ended_at: parseTimestamp(subscriber.ended_at, "ended_at"),
    failed_at: parseTimestamp(subscriber.failed_at, "failed_at"),
    free_trial_ends_at: parseTimestamp(subscriber.free_trial_ends_at, "free_trial_ends_at")
  };
}
__name(normalizeSubscription, "normalizeSubscription");
async function onRequestPost3({ request, env: env2 }) {
  if (!isGumroadConfigured2(env2)) {
    return jsonResponse3({ available: false });
  }
  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse3({ error: "Sign in to your Handy account to refresh Premium status." }, 401);
  }
  const supabaseUrl = env2.SUPABASE_URL.replace(/\/+$/, "");
  let authResponse;
  try {
    authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(4e3)
    });
  } catch (error3) {
    console.error("Could not verify the Handy account for Gumroad entitlement refresh.", error3);
    return jsonResponse3({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authResponse.ok) {
    return jsonResponse3({ error: "Your sign-in has expired. Sign in again to continue." }, 401);
  }
  let authUser;
  try {
    authUser = await authResponse.json();
  } catch {
    return jsonResponse3({ error: "Handy could not verify your account. Please try again." }, 502);
  }
  if (!authUser || typeof authUser.id !== "string" || !UUID_PATTERN3.test(authUser.id) || !isEmailVerified2(authUser) || typeof authUser.email !== "string" || !authUser.email.includes("@")) {
    return jsonResponse3({ error: "Verify your Handy account email to refresh Premium status." }, 403);
  }
  const email = authUser.email.trim().toLowerCase();
  const gumroadUrl = new URL(
    `https://api.gumroad.com/v2/products/${encodeURIComponent(env2.GUMROAD_PRODUCT_ID)}/subscribers`
  );
  gumroadUrl.searchParams.set("access_token", env2.GUMROAD_ACCESS_TOKEN);
  gumroadUrl.searchParams.set("email", email);
  let gumroadResponse;
  try {
    gumroadResponse = await fetch(gumroadUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5e3)
    });
  } catch (error3) {
    console.error("Could not retrieve Gumroad subscription status.", error3);
    return jsonResponse3({ error: "Gumroad could not verify your membership. Please try again." }, 502);
  }
  if (!gumroadResponse.ok) {
    console.error("Gumroad subscription lookup failed.", gumroadResponse.status);
    return jsonResponse3({ error: "Gumroad could not verify your membership. Please try again." }, 502);
  }
  let gumroadData;
  try {
    gumroadData = await gumroadResponse.json();
  } catch {
    return jsonResponse3({ error: "Gumroad returned an invalid membership response." }, 502);
  }
  if (gumroadData?.success !== true || !Array.isArray(gumroadData.subscribers)) {
    return jsonResponse3({ error: "Gumroad returned an invalid membership response." }, 502);
  }
  let subscriptions;
  try {
    subscriptions = gumroadData.subscribers.map((subscriber) => normalizeSubscription(subscriber, env2.GUMROAD_PRODUCT_ID, email)).filter(Boolean);
  } catch (error3) {
    console.error("Gumroad returned invalid subscription details.", error3);
    return jsonResponse3({ error: "Gumroad returned invalid membership details." }, 502);
  }
  const productMatchCount = gumroadData.subscribers.filter(
    (subscriber) => subscriber && subscriber.product_id === env2.GUMROAD_PRODUCT_ID
  ).length;
  const productAndEmailMatchCount = gumroadData.subscribers.filter(
    (subscriber) => subscriber && subscriber.product_id === env2.GUMROAD_PRODUCT_ID && typeof subscriber.email === "string" && subscriber.email.trim().toLowerCase() === email
  ).length;
  console.info("Gumroad entitlement lookup completed.", {
    returnedSubscriberCount: gumroadData.subscribers.length,
    productMatchCount,
    productAndEmailMatchCount,
    acceptedSubscriptionCount: subscriptions.length
  });
  let databaseResponse;
  try {
    databaseResponse = await fetch(
      `${supabaseUrl}/rest/v1/rpc/sync_handy_gumroad_subscription_snapshot`,
      {
        method: "POST",
        headers: {
          apikey: env2.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env2.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_user_id: authUser.id,
          p_email: email,
          p_product_id: env2.GUMROAD_PRODUCT_ID,
          p_subscriptions: subscriptions
        }),
        signal: AbortSignal.timeout(5e3)
      }
    );
  } catch (error3) {
    console.error("Could not save the verified Gumroad subscription snapshot.", error3);
    return jsonResponse3({ error: "Handy could not save your membership status. Please try again." }, 502);
  }
  if (!databaseResponse.ok) {
    console.error("Supabase rejected the verified Gumroad subscription snapshot.", databaseResponse.status);
    return jsonResponse3({ error: "Handy could not save your membership status. Please try again." }, 502);
  }
  let profile3;
  try {
    profile3 = await databaseResponse.json();
  } catch {
    return jsonResponse3({ error: "Handy returned an invalid membership status." }, 502);
  }
  if (!profile3 || typeof profile3.is_premium !== "boolean" || typeof profile3.premium_tier !== "string") {
    return jsonResponse3({ error: "Handy returned an invalid membership status." }, 502);
  }
  console.info("Gumroad subscription snapshot synchronized.", {
    acceptedSubscriptionCount: subscriptions.length,
    isPremium: profile3.is_premium,
    premiumTier: profile3.premium_tier
  });
  return jsonResponse3({
    available: true,
    isPremium: profile3.is_premium,
    premiumTier: profile3.premium_tier
  });
}
__name(onRequestPost3, "onRequestPost");

// api/billing/gumroad-status.js
function isHttpsOrigin4(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin4, "isHttpsOrigin");
function isGumroadProductUrl3(value) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password && (hostname === "gumroad.com" || hostname.endsWith(".gumroad.com")) && /^\/l\/[A-Za-z0-9_-]{1,255}$/.test(url.pathname) && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isGumroadProductUrl3, "isGumroadProductUrl");
function isProductId3(value) {
  return typeof value === "string" && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(value);
}
__name(isProductId3, "isProductId");
function isGumroadConfigured3(env2) {
  return Boolean(
    env2.SUPABASE_URL && isHttpsOrigin4(env2.SUPABASE_URL) && env2.SUPABASE_ANON_KEY && env2.SUPABASE_SERVICE_ROLE_KEY && env2.GUMROAD_ACCESS_TOKEN && isProductId3(env2.GUMROAD_PRODUCT_ID) && isGumroadProductUrl3(env2.GUMROAD_PRODUCT_URL)
  );
}
__name(isGumroadConfigured3, "isGumroadConfigured");
function onRequestGet({ env: env2 }) {
  const checks = {
    supabaseUrl: isHttpsOrigin4(env2.SUPABASE_URL),
    supabaseAnonKey: Boolean(env2.SUPABASE_ANON_KEY),
    supabaseServiceRoleKey: Boolean(env2.SUPABASE_SERVICE_ROLE_KEY),
    gumroadAccessToken: Boolean(env2.GUMROAD_ACCESS_TOKEN),
    gumroadProductId: isProductId3(env2.GUMROAD_PRODUCT_ID),
    gumroadProductUrl: isGumroadProductUrl3(env2.GUMROAD_PRODUCT_URL)
  };
  return Response.json(
    { available: isGumroadConfigured3(env2), checks },
    { headers: { "Cache-Control": "no-store" } }
  );
}
__name(onRequestGet, "onRequestGet");

// api/billing/paymongo-checkout.js
var UUID_PATTERN4 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var PRICE_CENTAVOS = 9900;
function jsonResponse4(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse4, "jsonResponse");
function isHttpsOrigin5(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin5, "isHttpsOrigin");
function isTestKey(value, prefix) {
  return typeof value === "string" && value.startsWith(prefix) && /^[A-Za-z0-9_]+$/.test(value);
}
__name(isTestKey, "isTestKey");
function isConfigured(env2) {
  return Boolean(
    isHttpsOrigin5(env2.SUPABASE_URL) && env2.SUPABASE_ANON_KEY && env2.SUPABASE_SERVICE_ROLE_KEY && isTestKey(env2.PAYMONGO_SECRET_KEY, "sk_test_") && isTestKey(env2.PAYMONGO_PUBLIC_KEY, "pk_test_") && env2.PAYMONGO_WEBHOOK_SECRET && /^plan_[A-Za-z0-9_-]{1,128}$/.test(env2.PAYMONGO_MONTHLY_PLAN_ID || "") && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(env2.GUMROAD_PRODUCT_ID || "") && isHttpsOrigin5(env2.BILLING_SITE_URL)
  );
}
__name(isConfigured, "isConfigured");
function isValidName(value) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 80 && !/[\u0000-\u001f\u007f]/.test(value);
}
__name(isValidName, "isValidName");
function isValidPhone(value) {
  return value === "" || typeof value === "string" && /^\+?\d{7,15}$/.test(value);
}
__name(isValidPhone, "isValidPhone");
function basicAuthorization(secretKey) {
  return `Basic ${btoa(`${secretKey}:`)}`;
}
__name(basicAuthorization, "basicAuthorization");
function databaseHeaders(env2) {
  return {
    apikey: env2.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env2.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json"
  };
}
__name(databaseHeaders, "databaseHeaders");
async function getPayMongoCustomerId(env2, userId) {
  const url = new URL(`${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/handy_paymongo_customers`);
  url.searchParams.set("select", "paymongo_customer_id");
  url.searchParams.set("user_id", `eq.${userId}`);
  url.searchParams.set("limit", "1");
  const response = await fetch(url, {
    headers: databaseHeaders(env2),
    signal: AbortSignal.timeout(5e3)
  });
  if (!response.ok) {
    console.error("Could not look up the PayMongo customer mapping.", response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows[0]?.paymongo_customer_id : null;
}
__name(getPayMongoCustomerId, "getPayMongoCustomerId");
async function savePayMongoCustomer(env2, userId, customerId) {
  const response = await fetch(
    `${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/handy_paymongo_customers`,
    {
      method: "POST",
      headers: {
        ...databaseHeaders(env2),
        Prefer: "resolution=ignore-duplicates,return=minimal"
      },
      body: JSON.stringify({
        user_id: userId,
        paymongo_customer_id: customerId
      }),
      signal: AbortSignal.timeout(5e3)
    }
  );
  if (!response.ok) {
    console.error("Could not save the PayMongo customer mapping.", response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
}
__name(savePayMongoCustomer, "savePayMongoCustomer");
async function saveCheckoutRecord(env2, table3, record) {
  const response = await fetch(
    `${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/${table3}`,
    {
      method: "POST",
      headers: {
        ...databaseHeaders(env2),
        Prefer: "return=minimal"
      },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(5e3)
    }
  );
  if (!response.ok) {
    console.error(`Could not save the PayMongo ${table3} record.`, response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
}
__name(saveCheckoutRecord, "saveCheckoutRecord");
async function payMongoRequest(env2, pathname, body) {
  const response = await fetch(`https://api.paymongo.com/v1/${pathname}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: basicAuthorization(env2.PAYMONGO_SECRET_KEY),
      Accept: "application/json",
      ...body ? { "Content-Type": "application/json" } : {}
    },
    ...body ? { body: JSON.stringify(body) } : {},
    signal: AbortSignal.timeout(8e3)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok) {
    console.error("PayMongo rejected the checkout request.", response.status);
    throw new Error("Secure checkout could not be started. Please try again.");
  }
  if (!result?.data) {
    console.error("PayMongo returned an invalid checkout response.");
    throw new Error("Secure checkout returned an invalid response. Please try again.");
  }
  return result.data;
}
__name(payMongoRequest, "payMongoRequest");
async function verifyHandyUser(request, env2) {
  const authorization = request.headers.get("Authorization") || "";
  const tokenMatch = authorization.match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return { error: jsonResponse4({ error: "Sign in to your Handy account before starting checkout." }, 401) };
  }
  let response;
  try {
    response = await fetch(`${env2.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(5e3)
    });
  } catch (error3) {
    console.error("Could not verify the Handy account for PayMongo checkout.", error3);
    return { error: jsonResponse4({ error: "Handy could not verify your account. Please try again." }, 502) };
  }
  if (!response.ok) {
    return { error: jsonResponse4({ error: "Your sign-in has expired. Sign in again to continue." }, 401) };
  }
  let authUser;
  try {
    authUser = await response.json();
  } catch {
    return { error: jsonResponse4({ error: "Handy could not verify your account. Please try again." }, 502) };
  }
  if (!authUser || typeof authUser.id !== "string" || !UUID_PATTERN4.test(authUser.id)) {
    return { error: jsonResponse4({ error: "Handy could not verify your account. Please sign in again." }, 401) };
  }
  if (typeof authUser.email !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(authUser.email) || typeof authUser.email_confirmed_at !== "string" && typeof authUser.confirmed_at !== "string") {
    return { error: jsonResponse4({ error: "Verify your Handy account email before starting a Premium purchase." }, 403) };
  }
  let profileResponse;
  try {
    const profileUrl = new URL(`${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/handy_profiles`);
    profileUrl.searchParams.set("select", "is_premium");
    profileUrl.searchParams.set("id", `eq.${authUser.id}`);
    profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(5e3)
    });
  } catch (error3) {
    console.error("Could not load the Handy profile for PayMongo checkout.", error3);
    return { error: jsonResponse4({ error: "Handy could not check your Premium status. Please try again." }, 502) };
  }
  if (!profileResponse.ok) {
    console.error("Handy profile lookup failed during PayMongo checkout.", profileResponse.status);
    return { error: jsonResponse4({ error: "Handy could not check your Premium status. Please try again." }, 502) };
  }
  let profiles;
  try {
    profiles = await profileResponse.json();
  } catch {
    return { error: jsonResponse4({ error: "Handy could not check your Premium status. Please try again." }, 502) };
  }
  if (!Array.isArray(profiles) || !profiles[0]) {
    return { error: jsonResponse4({ error: "Your Handy profile is not ready for checkout yet." }, 409) };
  }
  if (profiles[0].is_premium === true) {
    return { error: jsonResponse4({ error: "Handy Premium is already active on your account." }, 409) };
  }
  return { user: authUser };
}
__name(verifyHandyUser, "verifyHandyUser");
async function createPayMongoCustomer(env2, user, customerDetails) {
  let customerId = await getPayMongoCustomerId(env2, user.id);
  if (customerId) return customerId;
  const customer = await payMongoRequest(env2, "customers", {
    data: {
      attributes: {
        first_name: customerDetails.firstName.trim(),
        last_name: customerDetails.lastName.trim(),
        email: user.email,
        default_device: "email"
      }
    }
  });
  if (typeof customer.id !== "string" || !/^cus_[A-Za-z0-9]+$/.test(customer.id)) {
    console.error("PayMongo returned an invalid customer identifier.");
    throw new Error("Secure checkout returned an invalid response. Please try again.");
  }
  await savePayMongoCustomer(env2, user.id, customer.id);
  customerId = await getPayMongoCustomerId(env2, user.id);
  if (!customerId) {
    throw new Error("Secure checkout could not be started. Please try again.");
  }
  return customerId;
}
__name(createPayMongoCustomer, "createPayMongoCustomer");
async function verifyMonthlyPlan(env2) {
  const plan = await payMongoRequest(
    env2,
    `subscriptions/plans/${encodeURIComponent(env2.PAYMONGO_MONTHLY_PLAN_ID)}`
  );
  const attributes = plan.attributes;
  if (attributes?.amount !== PRICE_CENTAVOS || attributes?.currency !== "PHP" || attributes?.interval !== "month" || attributes?.interval_count !== 1) {
    console.error("The configured PayMongo plan is not the expected \u20B199 monthly plan.");
    throw new Error("The configured PayMongo plan must be PHP 99 billed every month.");
  }
}
__name(verifyMonthlyPlan, "verifyMonthlyPlan");
async function onRequestPost4({ request, env: env2 }) {
  if (!isConfigured(env2)) {
    return jsonResponse4({ error: "PayMongo test checkout is not configured for this site yet." }, 503);
  }
  let requestData;
  try {
    const requestText = await request.text();
    if (requestText.length > 2048) {
      return jsonResponse4({ error: "Checkout request is too large." }, 413);
    }
    requestData = JSON.parse(requestText);
  } catch {
    return jsonResponse4({ error: "Checkout request must be valid JSON." }, 400);
  }
  const { flow, paymentMethod, firstName, lastName, phone = "" } = requestData || {};
  const validFlow = flow === "subscription" && ["card", "paymaya"].includes(paymentMethod) || flow === "gcash" && paymentMethod === "gcash";
  if (!validFlow || !isValidName(firstName) || !isValidName(lastName) || !isValidPhone(phone)) {
    return jsonResponse4({ error: "The selected payment option or billing details are invalid." }, 400);
  }
  const verification = await verifyHandyUser(request, env2);
  if (verification.error) return verification.error;
  try {
    let paymentIntent;
    if (flow === "subscription") {
      await verifyMonthlyPlan(env2);
      const customerId = await createPayMongoCustomer(env2, verification.user, {
        firstName,
        lastName
      });
      const subscription = await payMongoRequest(env2, "subscriptions", {
        data: {
          attributes: {
            customer_id: customerId,
            plan_id: env2.PAYMONGO_MONTHLY_PLAN_ID
          }
        }
      });
      const subscriptionAttributes = subscription.attributes;
      const latestInvoice = subscriptionAttributes?.latest_invoice?.data || subscriptionAttributes?.latest_invoice;
      const invoiceIntent = latestInvoice?.payment_intent?.data || latestInvoice?.payment_intent;
      const intentId = typeof invoiceIntent === "string" ? invoiceIntent : invoiceIntent?.id;
      if (typeof subscription.id !== "string" || !/^sub_[A-Za-z0-9]+$/.test(subscription.id) || typeof subscriptionAttributes?.status !== "string" || typeof intentId !== "string" || !/^pi_[A-Za-z0-9]+$/.test(intentId)) {
        console.error("PayMongo returned incomplete subscription checkout details.");
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }
      const resolvedIntent = typeof invoiceIntent === "object" ? invoiceIntent : null;
      let clientKey = resolvedIntent?.client_key || resolvedIntent?.attributes?.client_key;
      if (typeof clientKey !== "string") {
        const retrievedIntent = await payMongoRequest(
          env2,
          `payment_intents/${encodeURIComponent(intentId)}`
        );
        clientKey = retrievedIntent.client_key || retrievedIntent.attributes?.client_key;
      }
      if (typeof clientKey !== "string") {
        console.error("PayMongo did not return a client key for the subscription invoice.");
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }
      await saveCheckoutRecord(env2, "handy_paymongo_subscriptions", {
        subscription_id: subscription.id,
        user_id: verification.user.id,
        paymongo_customer_id: customerId,
        plan_id: env2.PAYMONGO_MONTHLY_PLAN_ID,
        status: subscriptionAttributes.status,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      });
      paymentIntent = { id: intentId, client_key: clientKey };
    } else {
      paymentIntent = await payMongoRequest(env2, "payment_intents", {
        data: {
          attributes: {
            amount: PRICE_CENTAVOS,
            currency: "PHP",
            payment_method_allowed: ["gcash"],
            description: "Handy Premium - 30 days"
          }
        }
      });
      if (typeof paymentIntent.id !== "string" || !/^pi_[A-Za-z0-9]+$/.test(paymentIntent.id) || typeof paymentIntent.client_key !== "string") {
        console.error("PayMongo returned incomplete GCash checkout details.");
        throw new Error("Secure checkout returned an invalid response. Please try again.");
      }
      await saveCheckoutRecord(env2, "handy_paymongo_one_time_payments", {
        payment_intent_id: paymentIntent.id,
        user_id: verification.user.id,
        amount: PRICE_CENTAVOS,
        status: "pending"
      });
    }
    return jsonResponse4({
      flow,
      paymentIntentId: paymentIntent.id,
      clientKey: paymentIntent.client_key,
      publicKey: env2.PAYMONGO_PUBLIC_KEY,
      returnUrl: `${new URL(env2.BILLING_SITE_URL).origin}/?billing=return`,
      customer: {
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: verification.user.email,
        phone
      }
    });
  } catch (error3) {
    console.error("Could not start PayMongo checkout.", error3);
    return jsonResponse4({
      error: error3.message || "Secure checkout could not be started. Please try again."
    }, 502);
  }
}
__name(onRequestPost4, "onRequestPost");

// api/billing/paymongo-entitlement.js
var UUID_PATTERN5 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var GUMROAD_PRODUCT_PATTERN = /^[A-Za-z0-9_+/-]{1,128}={0,2}$/;
function jsonResponse5(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse5, "jsonResponse");
async function onRequestPost5({ request, env: env2 }) {
  if (!env2.SUPABASE_URL || !env2.SUPABASE_ANON_KEY || !env2.SUPABASE_SERVICE_ROLE_KEY || !GUMROAD_PRODUCT_PATTERN.test(env2.GUMROAD_PRODUCT_ID || "")) {
    return jsonResponse5({ error: "Premium status is not configured." }, 503);
  }
  const tokenMatch = (request.headers.get("Authorization") || "").match(/^Bearer ([^\s]+)$/i);
  if (!tokenMatch) {
    return jsonResponse5({ error: "Sign in to verify your Premium status." }, 401);
  }
  let authResponse;
  try {
    authResponse = await fetch(`${env2.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/user`, {
      headers: {
        apikey: env2.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${tokenMatch[1]}`
      },
      signal: AbortSignal.timeout(5e3)
    });
  } catch (error3) {
    console.error("Could not verify the Handy account for Premium status.", error3);
    return jsonResponse5({ error: "Premium status could not be verified. Please try again." }, 502);
  }
  if (!authResponse.ok) {
    return jsonResponse5({ error: "Your sign-in has expired. Sign in again to continue." }, 401);
  }
  let authUser;
  try {
    authUser = await authResponse.json();
  } catch {
    return jsonResponse5({ error: "Premium status could not be verified. Please try again." }, 502);
  }
  if (typeof authUser?.id !== "string" || !UUID_PATTERN5.test(authUser.id)) {
    return jsonResponse5({ error: "Premium status could not be verified. Please sign in again." }, 401);
  }
  let databaseResponse;
  try {
    databaseResponse = await fetch(
      `${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/refresh_handy_premium_entitlement`,
      {
        method: "POST",
        headers: {
          apikey: env2.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env2.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_user_id: authUser.id,
          p_gumroad_product_id: env2.GUMROAD_PRODUCT_ID
        }),
        signal: AbortSignal.timeout(8e3)
      }
    );
  } catch (error3) {
    console.error("Could not refresh the Handy Premium entitlement.", error3);
    return jsonResponse5({ error: "Premium status could not be refreshed. Please try again." }, 502);
  }
  if (!databaseResponse.ok) {
    console.error("Supabase rejected the Premium entitlement refresh.", databaseResponse.status);
    return jsonResponse5({ error: "Premium status could not be refreshed. Please try again." }, 502);
  }
  let entitlement;
  try {
    entitlement = await databaseResponse.json();
  } catch {
    return jsonResponse5({ error: "Premium status returned an invalid response." }, 502);
  }
  if (typeof entitlement?.is_premium !== "boolean" || typeof entitlement?.premium_tier !== "string") {
    return jsonResponse5({ error: "Premium status returned an invalid response." }, 502);
  }
  return jsonResponse5({
    isPremium: entitlement.is_premium,
    premiumTier: entitlement.premium_tier
  });
}
__name(onRequestPost5, "onRequestPost");

// api/billing/paymongo-status.js
function isHttpsOrigin6(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin6, "isHttpsOrigin");
function isTestKey2(value, prefix) {
  return typeof value === "string" && value.startsWith(prefix) && /^[A-Za-z0-9_]+$/.test(value);
}
__name(isTestKey2, "isTestKey");
function isPlanId(value) {
  return typeof value === "string" && /^plan_[A-Za-z0-9_-]{1,128}$/.test(value);
}
__name(isPlanId, "isPlanId");
function isGumroadProductId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_+/-]{1,128}={0,2}$/.test(value);
}
__name(isGumroadProductId, "isGumroadProductId");
function getConfiguration(env2) {
  const checks = {
    supabaseUrl: isHttpsOrigin6(env2.SUPABASE_URL),
    supabaseAnonKey: Boolean(env2.SUPABASE_ANON_KEY),
    supabaseServiceRoleKey: Boolean(env2.SUPABASE_SERVICE_ROLE_KEY),
    paymongoSecretKey: isTestKey2(env2.PAYMONGO_SECRET_KEY, "sk_test_"),
    paymongoPublicKey: isTestKey2(env2.PAYMONGO_PUBLIC_KEY, "pk_test_"),
    paymongoWebhookSecret: Boolean(env2.PAYMONGO_WEBHOOK_SECRET),
    paymongoMonthlyPlanId: isPlanId(env2.PAYMONGO_MONTHLY_PLAN_ID),
    gumroadProductId: isGumroadProductId(env2.GUMROAD_PRODUCT_ID),
    billingSiteUrl: isHttpsOrigin6(env2.BILLING_SITE_URL)
  };
  const common = checks.supabaseUrl && checks.supabaseAnonKey && checks.supabaseServiceRoleKey && checks.paymongoSecretKey && checks.paymongoPublicKey && checks.paymongoWebhookSecret && checks.gumroadProductId && checks.billingSiteUrl;
  return {
    available: common && checks.paymongoMonthlyPlanId,
    checks
  };
}
__name(getConfiguration, "getConfiguration");
function onRequestGet2({ env: env2 }) {
  const configuration = getConfiguration(env2);
  return Response.json(
    {
      available: configuration.available,
      publicKey: configuration.available ? env2.PAYMONGO_PUBLIC_KEY : null,
      checks: configuration.checks
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
__name(onRequestGet2, "onRequestGet");

// api/billing/paymongo-webhook.js
var MAX_WEBHOOK_BYTES = 262144;
var SUBSCRIPTION_EVENTS = /* @__PURE__ */ new Set([
  "subscription.created",
  "subscription.updated",
  "subscription.cancelled"
]);
var SUBSCRIPTION_STATUSES2 = /* @__PURE__ */ new Set([
  "incomplete",
  "incomplete_cancelled",
  "active",
  "past_due",
  "unpaid",
  "cancelled"
]);
var GUMROAD_PRODUCT_PATTERN2 = /^[A-Za-z0-9_+/-]{1,128}={0,2}$/;
function jsonResponse6(body, status = 200) {
  return Response.json(body, { status });
}
__name(jsonResponse6, "jsonResponse");
function isTestKey3(value) {
  return typeof value === "string" && value.startsWith("sk_test_") && /^[A-Za-z0-9_]+$/.test(value);
}
__name(isTestKey3, "isTestKey");
function isConfigured2(env2) {
  try {
    const url = new URL(env2.SUPABASE_URL);
    return url.protocol === "https:" && Boolean(env2.SUPABASE_SERVICE_ROLE_KEY) && Boolean(env2.PAYMONGO_WEBHOOK_SECRET) && isTestKey3(env2.PAYMONGO_SECRET_KEY) && /^plan_[A-Za-z0-9_-]{1,128}$/.test(env2.PAYMONGO_MONTHLY_PLAN_ID || "") && GUMROAD_PRODUCT_PATTERN2.test(env2.GUMROAD_PRODUCT_ID || "");
  } catch {
    return false;
  }
}
__name(isConfigured2, "isConfigured");
async function readBoundedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let totalLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalLength += value.length;
    if (totalLength > MAX_WEBHOOK_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}
__name(readBoundedBody, "readBoundedBody");
function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
async function createHmac(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toHex(new Uint8Array(
    await crypto.subtle.sign("HMAC", key, message)
  ));
}
__name(createHmac, "createHmac");
function prefixBody(prefix, body) {
  const prefixBytes = new TextEncoder().encode(prefix);
  const message = new Uint8Array(prefixBytes.length + body.length);
  message.set(prefixBytes);
  message.set(body, prefixBytes.length);
  return message;
}
__name(prefixBody, "prefixBody");
function signaturesMatch(expected, supplied) {
  if (!/^[\da-f]{64}$/i.test(supplied || "")) return false;
  const normalized = supplied.toLowerCase();
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ normalized.charCodeAt(index);
  }
  return difference === 0;
}
__name(signaturesMatch, "signaturesMatch");
async function verifySignature(body, header, secret) {
  const parts = Object.fromEntries(
    (header || "").split(/[;,]/).map((part) => {
      const separator = part.indexOf("=");
      return separator < 0 ? ["", ""] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
    }).filter(([key, value]) => key && value)
  );
  if (parts.t && parts.te) {
    const timestampedSignature = await createHmac(
      secret,
      prefixBody(`${parts.t}.`, body)
    );
    if (signaturesMatch(timestampedSignature, parts.te)) return true;
  }
  const rawBodySignature = await createHmac(secret, body);
  return signaturesMatch(rawBodySignature, parts.te || header);
}
__name(verifySignature, "verifySignature");
function toIsoDate(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value * 1e3).toISOString();
  }
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  return (/* @__PURE__ */ new Date()).toISOString();
}
__name(toIsoDate, "toIsoDate");
function basicAuthorization2(secretKey) {
  return `Basic ${btoa(`${secretKey}:`)}`;
}
__name(basicAuthorization2, "basicAuthorization");
async function payMongoGet(env2, pathname) {
  const response = await fetch(`https://api.paymongo.com/v1/${pathname}`, {
    headers: {
      Authorization: basicAuthorization2(env2.PAYMONGO_SECRET_KEY),
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(8e3)
  });
  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok || !result?.data) {
    console.error("Could not verify the PayMongo webhook resource.", response.status);
    throw new Error("PayMongo resource verification failed.");
  }
  return result.data;
}
__name(payMongoGet, "payMongoGet");
async function saveWebhookEvent(env2, event) {
  const response = await fetch(
    `${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/apply_paymongo_webhook_event`,
    {
      method: "POST",
      headers: {
        apikey: env2.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env2.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...event,
        p_gumroad_product_id: env2.GUMROAD_PRODUCT_ID,
        p_updated_at: event.p_updated_at || (/* @__PURE__ */ new Date()).toISOString()
      }),
      signal: AbortSignal.timeout(8e3)
    }
  );
  if (!response.ok) {
    console.error("Supabase rejected the PayMongo webhook event.", response.status);
    throw new Error("PayMongo event could not be saved.");
  }
}
__name(saveWebhookEvent, "saveWebhookEvent");
async function processPaymentEvent(env2, eventId, eventName, eventData) {
  const payment = eventData?.data;
  const paymentAttributes = payment?.attributes;
  const paymentIntentId = paymentAttributes?.payment_intent_id;
  if (payment?.type !== "payment" || typeof paymentIntentId !== "string" || paymentAttributes.description !== "Handy Premium - 30 days") {
    return new Response(null, { status: 204 });
  }
  const paymentIntent = await payMongoGet(
    env2,
    `payment_intents/${encodeURIComponent(paymentIntentId)}`
  );
  const attributes = paymentIntent.attributes;
  if (paymentIntent.id !== paymentIntentId || attributes?.amount !== 9900 || attributes?.currency !== "PHP") {
    return jsonResponse6({ error: "PayMongo payment details are invalid." }, 400);
  }
  const paid = eventName === "payment.paid" && paymentAttributes.status === "paid" && attributes.status === "succeeded";
  await saveWebhookEvent(env2, {
    p_event_id: eventId,
    p_event_name: eventName,
    p_subscription_id: null,
    p_customer_id: null,
    p_plan_id: null,
    p_subscription_status: null,
    p_payment_intent_id: paymentIntentId,
    p_payment_paid: paid
  });
  return new Response(null, { status: 200 });
}
__name(processPaymentEvent, "processPaymentEvent");
async function processSubscriptionEvent(env2, eventId, eventName, eventData) {
  const resourceId = eventData?.id;
  if (eventData?.type !== "subscription" || typeof resourceId !== "string") {
    return jsonResponse6({ error: "PayMongo subscription details are invalid." }, 400);
  }
  const subscription = await payMongoGet(
    env2,
    `subscriptions/${encodeURIComponent(resourceId)}`
  );
  const attributes = subscription.attributes;
  const customerId = attributes?.customer_id;
  const planId = attributes?.plan_id;
  const status = attributes?.status;
  if (subscription.id !== resourceId || typeof customerId !== "string" || !/^cus_[A-Za-z0-9]+$/.test(customerId) || planId !== env2.PAYMONGO_MONTHLY_PLAN_ID || !SUBSCRIPTION_STATUSES2.has(status)) {
    return new Response(null, { status: 204 });
  }
  const plan = await payMongoGet(
    env2,
    `subscriptions/plans/${encodeURIComponent(planId)}`
  );
  if (plan.attributes?.amount !== 9900 || plan.attributes?.currency !== "PHP" || plan.attributes?.interval !== "month" || plan.attributes?.interval_count !== 1) {
    return new Response(null, { status: 204 });
  }
  await saveWebhookEvent(env2, {
    p_event_id: eventId,
    p_event_name: eventName,
    p_subscription_id: resourceId,
    p_customer_id: customerId,
    p_plan_id: planId,
    p_subscription_status: status,
    p_payment_intent_id: null,
    p_payment_paid: false,
    p_updated_at: toIsoDate(attributes.updated_at)
  });
  return new Response(null, { status: 200 });
}
__name(processSubscriptionEvent, "processSubscriptionEvent");
async function onRequestPost6({ request, env: env2 }) {
  if (!isConfigured2(env2)) {
    return jsonResponse6({ error: "PayMongo test webhook is not configured." }, 503);
  }
  let body;
  try {
    body = await readBoundedBody(request);
  } catch (error3) {
    console.error("Could not read the PayMongo webhook body.", error3);
    return jsonResponse6({ error: "Webhook request could not be read." }, 400);
  }
  if (!body) return jsonResponse6({ error: "Webhook request is too large." }, 413);
  let signatureIsValid = false;
  try {
    signatureIsValid = await verifySignature(
      body,
      request.headers.get("X-Paymongo-Signature") || "",
      env2.PAYMONGO_WEBHOOK_SECRET
    );
  } catch (error3) {
    console.error("Could not verify the PayMongo webhook signature.", error3);
    return jsonResponse6({ error: "Webhook signature could not be verified." }, 401);
  }
  if (!signatureIsValid) {
    return jsonResponse6({ error: "Webhook signature is invalid." }, 401);
  }
  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return jsonResponse6({ error: "Webhook payload must be valid JSON." }, 400);
  }
  const event = payload?.data;
  const eventId = event?.id;
  const attributes = event?.attributes;
  const eventName = attributes?.type;
  if (event?.type !== "event" || typeof eventId !== "string" || !/^evt_[A-Za-z0-9]+$/.test(eventId) || attributes?.livemode !== false || typeof eventName !== "string") {
    return jsonResponse6({ error: "PayMongo webhook event details are invalid." }, 400);
  }
  try {
    if (eventName === "payment.paid" || eventName === "payment.failed") {
      return await processPaymentEvent(env2, eventId, eventName, attributes);
    }
    if (SUBSCRIPTION_EVENTS.has(eventName)) {
      return await processSubscriptionEvent(env2, eventId, eventName, attributes.data);
    }
  } catch (error3) {
    console.error("Could not process the PayMongo webhook event.", eventId, error3);
    return jsonResponse6({ error: "Subscription update could not be saved." }, 502);
  }
  return new Response(null, { status: 204 });
}
__name(onRequestPost6, "onRequestPost");

// api/billing/status.js
function isHttpsOrigin7(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}
__name(isHttpsOrigin7, "isHttpsOrigin");
function isPositiveInteger2(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
}
__name(isPositiveInteger2, "isPositiveInteger");
function isTestModeValid2(env2) {
  return env2.LEMONSQUEEZY_TEST_MODE === void 0 || env2.LEMONSQUEEZY_TEST_MODE === "true" || env2.LEMONSQUEEZY_TEST_MODE === "false";
}
__name(isTestModeValid2, "isTestModeValid");
function isBillingConfigured2(env2) {
  return Boolean(
    env2.SUPABASE_URL && isHttpsOrigin7(env2.SUPABASE_URL) && env2.SUPABASE_ANON_KEY && env2.SUPABASE_SERVICE_ROLE_KEY && env2.LEMONSQUEEZY_API_KEY && env2.LEMONSQUEEZY_WEBHOOK_SECRET && isPositiveInteger2(env2.LEMONSQUEEZY_STORE_ID) && isPositiveInteger2(env2.LEMONSQUEEZY_YEARLY_VARIANT_ID) && isHttpsOrigin7(env2.BILLING_SITE_URL) && isTestModeValid2(env2)
  );
}
__name(isBillingConfigured2, "isBillingConfigured");
function onRequestGet3({ env: env2 }) {
  return Response.json(
    { available: isBillingConfigured2(env2) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
__name(onRequestGet3, "onRequestGet");

// api/billing/webhook.js
var MAX_WEBHOOK_BYTES2 = 262144;
var UUID_PATTERN6 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var SUBSCRIPTION_EVENTS2 = /* @__PURE__ */ new Set([
  "subscription_created",
  "subscription_updated",
  "subscription_cancelled",
  "subscription_resumed",
  "subscription_expired",
  "subscription_paused",
  "subscription_unpaused"
]);
var SUBSCRIPTION_STATUSES3 = /* @__PURE__ */ new Set([
  "on_trial",
  "active",
  "paused",
  "past_due",
  "unpaid",
  "cancelled",
  "expired"
]);
function jsonResponse7(body, status = 200) {
  return Response.json(body, { status });
}
__name(jsonResponse7, "jsonResponse");
function isPositiveInteger3(value) {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
}
__name(isPositiveInteger3, "isPositiveInteger");
function isTestModeValid3(env2) {
  return env2.LEMONSQUEEZY_TEST_MODE === void 0 || env2.LEMONSQUEEZY_TEST_MODE === "true" || env2.LEMONSQUEEZY_TEST_MODE === "false";
}
__name(isTestModeValid3, "isTestModeValid");
function isWebhookConfigured(env2) {
  try {
    const supabaseUrl = new URL(env2.SUPABASE_URL);
    return supabaseUrl.protocol === "https:" && Boolean(env2.SUPABASE_SERVICE_ROLE_KEY) && Boolean(env2.LEMONSQUEEZY_WEBHOOK_SECRET) && isPositiveInteger3(env2.LEMONSQUEEZY_STORE_ID) && isPositiveInteger3(env2.LEMONSQUEEZY_YEARLY_VARIANT_ID) && isTestModeValid3(env2);
  } catch {
    return false;
  }
}
__name(isWebhookConfigured, "isWebhookConfigured");
async function readBoundedBody2(request) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let totalLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalLength += value.length;
    if (totalLength > MAX_WEBHOOK_BYTES2) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}
__name(readBoundedBody2, "readBoundedBody");
function toHex2(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(toHex2, "toHex");
async function verifySignature2(body, signature, secret) {
  if (!/^[\da-f]{64}$/i.test(signature || "")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const expected = toHex2(new Uint8Array(await crypto.subtle.sign("HMAC", key, body)));
  const supplied = signature.toLowerCase();
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ supplied.charCodeAt(index);
  }
  return difference === 0;
}
__name(verifySignature2, "verifySignature");
function parseIsoDate(value, fieldName) {
  if (value === null || value === void 0) return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new Error(`Invalid ${fieldName}`);
  }
  return new Date(value).toISOString();
}
__name(parseIsoDate, "parseIsoDate");
async function onRequestPost7({ request, env: env2 }) {
  if (!isWebhookConfigured(env2)) {
    return jsonResponse7({ error: "Billing webhook is not configured." }, 503);
  }
  let body;
  try {
    body = await readBoundedBody2(request);
  } catch (error3) {
    console.error("Could not read the Lemon Squeezy webhook body.", error3);
    return jsonResponse7({ error: "Webhook request could not be read." }, 400);
  }
  if (!body) return jsonResponse7({ error: "Webhook request is too large." }, 413);
  const signature = request.headers.get("X-Signature") || "";
  let signatureIsValid = false;
  try {
    signatureIsValid = await verifySignature2(body, signature, env2.LEMONSQUEEZY_WEBHOOK_SECRET);
  } catch (error3) {
    console.error("Could not verify the Lemon Squeezy webhook signature.", error3);
    return jsonResponse7({ error: "Webhook signature could not be verified." }, 401);
  }
  if (!signatureIsValid) {
    return jsonResponse7({ error: "Webhook signature is invalid." }, 401);
  }
  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return jsonResponse7({ error: "Webhook payload must be valid JSON." }, 400);
  }
  const eventName = request.headers.get("X-Event-Name");
  if (!eventName || eventName !== payload?.meta?.event_name) {
    return jsonResponse7({ error: "Webhook event name is invalid." }, 400);
  }
  if (!SUBSCRIPTION_EVENTS2.has(eventName)) {
    return new Response(null, { status: 204 });
  }
  const subscription = payload?.data;
  const attributes = subscription?.attributes;
  const userId = payload?.meta?.custom_data?.user_id;
  if (subscription?.type !== "subscriptions" || typeof subscription.id !== "string" || !/^[1-9]\d*$/.test(subscription.id) || !attributes || !UUID_PATTERN6.test(userId || "") || String(attributes.store_id) !== env2.LEMONSQUEEZY_STORE_ID || String(attributes.variant_id) !== env2.LEMONSQUEEZY_YEARLY_VARIANT_ID || !SUBSCRIPTION_STATUSES3.has(attributes.status) || !/^[1-9]\d*$/.test(String(attributes.customer_id)) || typeof attributes.test_mode !== "boolean" || attributes.test_mode !== (env2.LEMONSQUEEZY_TEST_MODE === "true")) {
    return jsonResponse7({ error: "Webhook subscription details are invalid." }, 400);
  }
  let renewsAt;
  let endsAt;
  let updatedAt;
  try {
    renewsAt = parseIsoDate(attributes.renews_at, "renews_at");
    endsAt = parseIsoDate(attributes.ends_at, "ends_at");
    updatedAt = parseIsoDate(attributes.updated_at, "updated_at");
    if (!updatedAt) throw new Error("Missing updated_at");
  } catch {
    return jsonResponse7({ error: "Webhook subscription dates are invalid." }, 400);
  }
  const eventId = toHex2(new Uint8Array(await crypto.subtle.digest("SHA-256", body)));
  let databaseResponse;
  try {
    databaseResponse = await fetch(
      `${env2.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/rpc/apply_lemonsqueezy_subscription_event`,
      {
        method: "POST",
        headers: {
          apikey: env2.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env2.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          p_event_id: eventId,
          p_event_name: eventName,
          p_user_id: userId,
          p_store_id: Number(attributes.store_id),
          p_variant_id: Number(attributes.variant_id),
          p_subscription_id: subscription.id,
          p_customer_id: Number(attributes.customer_id),
          p_status: attributes.status,
          p_renews_at: renewsAt,
          p_ends_at: endsAt,
          p_updated_at: updatedAt
        })
      }
    );
  } catch (error3) {
    console.error("Could not save the Lemon Squeezy subscription event.", eventId, error3);
    return jsonResponse7({ error: "Subscription update could not be saved." }, 502);
  }
  if (!databaseResponse.ok) {
    console.error("Supabase rejected the Lemon Squeezy subscription event.", eventId, databaseResponse.status);
    return jsonResponse7({ error: "Subscription update could not be saved." }, 502);
  }
  return new Response(null, { status: 200 });
}
__name(onRequestPost7, "onRequestPost");

// ../.wrangler/tmp/pages-601rNG/functionsRoutes-0.022652552551422733.mjs
var routes = [
  {
    routePath: "/api/billing/checkout",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/billing/gumroad-checkout",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/billing/gumroad-entitlement",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/billing/gumroad-status",
    mountPath: "/api/billing",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/billing/paymongo-checkout",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/api/billing/paymongo-entitlement",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/api/billing/paymongo-status",
    mountPath: "/api/billing",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/billing/paymongo-webhook",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost6]
  },
  {
    routePath: "/api/billing/status",
    mountPath: "/api/billing",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/billing/webhook",
    mountPath: "/api/billing",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost7]
  }
];

// ../node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count3 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count3--;
          if (count3 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count3++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count3)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");

// ../node_modules/wrangler/templates/pages-template-worker.ts
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env2, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context2 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env2,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context2);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error3) {
      if (isFailOpen) {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error3;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
export {
  pages_template_worker_default as default
};
