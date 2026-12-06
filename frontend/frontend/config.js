// ===============================================================
// AgriPulse Frontend → Backend API config
// Change this if your backend runs on a different host/port.
// ===============================================================
const _apiHost = window.location.hostname || "localhost";
const _apiProto = window.location.protocol === "https:" ? "https:" : "http:";
const _devPorts = new Set(["3000", "5500", "5173", "8080"]);
window.AGRIPULSE_API = _devPorts.has(window.location.port)
    ? `${_apiProto}//${_apiHost}:8000`
    : window.location.origin;
