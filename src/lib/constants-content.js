/* global window */
(function (root) {
  root.UNI_CONSTANTS = {
    MESSAGE_TYPES: {
      QUERY: "UNI_QUERY",
      GET_SETTINGS: "UNI_GET_SETTINGS"
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : window);