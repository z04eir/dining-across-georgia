const pc = require('/tmp/geo/polygon-clipping-0.15.7/package/dist/polygon-clipping.umd.js');
const tj = require('/tmp/tj/package/dist/topojson-client.js');
const ts = require('/tmp/geo/topojson-server-3.0.1/package/dist/topojson-server.js');
const fs = require('fs');
const src = process.argv[2] || '/home/user/dining-across-georgia/world.json';
const t = JSON.parse(fs.readFileSync(src));
const fc = tj.feature(t, t.objects.countries);
const get = id => fc.features.find(f => f.id === id);
// polygon-clipping winds outer rings counter-clockwise; d3-geo wants them clockwise.
const d3wind = mp => mp.map(poly => poly.map(ring => ring.slice().reverse()));
const asMP = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
const isr = get('376'), pse = get('275'), syr = get('760');
// Land east of the 1923 Mandate line (Jordan River / east shore of the Sea of Galilee): the Golan Heights.
const east = [[[35.62,33.6],[35.62,33.25],[35.64,33.05],[35.62,32.90],[35.65,32.80],[35.63,32.70],[35.57,32.64],[35.57,32.60],[36.6,32.60],[36.6,33.6],[35.62,33.6]]];
let pal = pc.union(asMP(isr.geometry), asMP(pse.geometry));
const golan = pc.intersection(pal, east);
pal = pc.difference(pal, east);
const syria = pc.union(asMP(syr.geometry), golan);
const feats = fc.features.filter(f => !['376','275','760'].includes(f.id));
feats.push({type:'Feature', id:'275', properties:{name:'Occupied Palestine'}, geometry:{type:'MultiPolygon', coordinates: d3wind(pal)}});
feats.push({type:'Feature', id:'760', properties:{name:'Syria'}, geometry:{type:'MultiPolygon', coordinates: d3wind(syria)}});
console.log('golan pieces', golan.length, 'pal pieces', pal.length, pal.map(p=>p.length));
let topo = ts.topology({countries: {type:'FeatureCollection', features: feats}}, 1e5);
fs.writeFileSync('/tmp/geo/world.json', JSON.stringify(topo));
// verify: Palestine and Syria share a border with Jordan/Lebanon; Palestine has no internal holes
const back = tj.feature(topo, topo.objects.countries).features;
console.log(back.length, fc.features.length, back.find(f=>f.id==='275').geometry.type);
