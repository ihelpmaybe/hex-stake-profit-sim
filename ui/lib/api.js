/** Relative API so GitHub project Pages (/repo/) and local server both work. */

export function apiUrl(path) {
  const clean = String(path).replace(/^\//, "");
  return new URL(clean, location.href).href;
}

export async function post(path, body) {
  let res;
  try {
    res = await fetch(apiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Can't reach the sim. On Pages wait for data warm; locally run npm start.",
    );
  }
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(res.ok ? "Bad JSON from server" : `Server error ${res.status}`);
  }
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
