// An invented donor table with the usual mess: missing dates, repeated rows, people who asked not to be written to.
(function (g) {
  'use strict';
  g.sampleCSV = function (today = new Date(), people = 1000) {
    let s = 20261222; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = a => a[Math.floor(rnd() * a.length)], two = n => String(n).padStart(2, '0');
    const malay = ['Aisha', 'Nurul', 'Farid', 'Hafiz', 'Siti', 'Amir', 'Zara', 'Iman', 'Rizal', 'Laila', 'Danial', 'Hana'], fathers = ['Rahman', 'Ismail', 'Yusof', 'Hassan', 'Osman', 'Karim', 'Salleh', 'Zain'];
    const sur = ['Tan', 'Lim', 'Lee', 'Wong', 'Ng', 'Chong', 'Goh', 'Teoh'], given = ['Wei Ling', 'Mei Yee', 'Jia Hui', 'Kok Wai', 'Jun Hao', 'Li Shan', 'Zhi Wei', 'Pei Shan'];
    const tamil = ['Kumar', 'Priya', 'Anand', 'Kavitha', 'Suresh', 'Divya', 'Ravi', 'Meena'], tamilF = ['Raj', 'Nair', 'Pillai', 'Maniam', 'Krishnan', 'Subra'];
    const animals = ['Luna', 'Toby', 'Mimi', 'Bruno', 'Kiki', 'Tompok', 'Oyen', 'Comot'];
    const rows = [], base = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    for (let i = 0; i < people; i++) {
      const k = rnd(), name = k < .5 ? `${pick(malay)} ${pick(fathers)}` : k < .8 ? `${pick(sur)} ${pick(given)}` : `${pick(tamil)} ${pick(tamilF)}`;
      const mail = `${name.toLowerCase().replace(/ /g, '.')}.${i + 1}@example.com`, usual = pick([10, 20, 20, 30, 30, 50, 50, 50, 100, 200]);
      const n = 1 + Math.min(14, Math.floor(-Math.log(1 - rnd()) * 1.9)), last = Math.floor(20 + rnd() * rnd() * 900), gap = 40 + rnd() * 200, stop = rnd() < .012;
      for (let j = 0; j < n; j++) {
        const t = new Date(base - Math.floor(last + j * gap * (.6 + rnd() * .8)) * 864e5);
        rows.push([t.getTime(), name, mail, `${two(t.getUTCDate())}/${two(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`, (usual * pick([1, 1, 1, 1, .5, 2])).toFixed(2), rnd() < .66 ? pick(animals) : '', stop ? 'yes' : '']);
      }
    }
    rows.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < 12; i++) rows[Math.floor(rnd() * rows.length)][3] = '';
    for (let i = 0; i < 7; i++) { const at = Math.floor(rnd() * rows.length); rows.splice(at, 0, [...rows[at]]); }
    return ['Donor name,Email,Date,Amount (RM),Animal,Do not contact', ...rows.map(r => r.slice(1).join(','))].join('\r\n');
  };
  if (typeof module !== 'undefined') module.exports = g.sampleCSV;
})(typeof window !== 'undefined' ? window : globalThis);
