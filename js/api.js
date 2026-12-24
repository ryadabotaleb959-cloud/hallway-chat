// All communication with the server (AJAX).
const Api = {
  // JSON requests
  call: function (action, data) {
    const body = new URLSearchParams(Object.assign({ action: action, token: sessionStorage.getItem('token') || '' }, data));
    return fetch('api.php', { method: 'POST', body: body }).then((response) => response.json().then((json) => {
      if (!json.ok) throw Object.assign(new Error(json.error), { status: response.status });
      return json;
    }));
  },
  // XML request: parse the rooms document into plain objects
  rooms: function () {
    return fetch('rooms.php', { cache: 'no-store' }).then((r) => r.text()).then((text) => {
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      return Array.from(doc.getElementsByTagName('room'), (node) => ({
        id: node.getAttribute('id'),
        name: node.getAttribute('name'),
        description: node.getAttribute('description'),
        online: Number(node.getAttribute('online'))
      }));
    });
  }
};
