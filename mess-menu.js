// Transcribed from the user-provided Naina Caters junior boys' mess schedule,
// ABES Boys' Hostel, ABESEC & ABESBS, Ghaziabad; effective 2 November 2026.
export const MESS_SOURCE = 'Naina Caters • I & II Year Boys\' Hostel • W.E.F. 2 Nov 2026';
export const MESS_WEEK = {
 Monday:{breakfast:'Veg fried idli / plain idli, sambar, coconut chutney, red chutney, tea, milk, seasonal fruit',lunch:'Mixed vegetables, rajma, roti, rice, mixed salad, boondi raita, half lemon',snacks:'Burger, tomato/chilli sauce, chaat masala, tea',dinner:'Arhar dal, aloo palak / aloo methi, rice, roti, suji halwa, sweetcorn soup (matar mushroom / moong dal halwa once a month)'},
 Tuesday:{breakfast:'Gobhi paratha, pickle, milk, tea, seasonal fruit',lunch:'Small kabuli chole, pumpkin (kashifal), roti, jeera rice, mixed salad, curd, half lemon',snacks:'Macaroni / chowmein, tomato and chilli sauce, coffee',dinner:'Mixed dal, aloo matar patta gobhi, rice, roti, butterscotch/chocolate ice cream, mixed salad'},
 Wednesday:{breakfast:'Aloo paratha, green chutney, tea, curd, seasonal fruit',lunch:'Tahri, aloo tamatar sabji, roti, salad, curd, half lemon, green chutney',snacks:'Bhelpuri, tea',dinner:'Palak paneer / kadhai paneer, aloo pyaaz, puri / roti, vegetable pulao, mixed soup'},
 Thursday:{breakfast:'Pav bhaji, tea, milk, butter, seasonal fruit',lunch:'Aloo pyaj sabji, kadhi, rice, roti, salad, fried papad, half lemon',snacks:'Bread pakoda, chilli/tomato sauce, tea',dinner:'Dal makhani, aloo gobhi, roti, rice, gulab jamun, mixed salad, achar'},
 Friday:{breakfast:'Aloo pyaaz paratha, pickle, tea, curd, seasonal fruit',lunch:'Aloo matar jeera, arhar dal, roti, rice, mixed salad, boondi raita, half lemon',snacks:'Poha with peanuts, tea',dinner:'Chhole, aloo beans, rice, roti, besan laddoo, sweetcorn soup, achar'},
 Saturday:{breakfast:'Aloo tamatar sabji, puri, fried mirchi, tea, jalebi, curd, seasonal fruit',lunch:'Chana dal, aloo soyabean shimla (dry) with onion gravy, rice, roti, curd, mixed salad, half lemon',snacks:'Large samosa, tomato/chilli sauce, tea',dinner:'Arhar dal, lauki, rice, roti, mixed salad'},
 Sunday:{breakfast:'Aloo pyaaz sandwich, tomato sauce, cornflakes, milk, tea, mixed fruit, chaat masala',lunch:'Big kabuli chhole, bhature, fried mirchi, vinegar onions, jeera rice, cold drink, pickle, veg raita',snacks:'Off — no snacks service',dinner:'Kali masoor dal, aloo gajar with matar, rice, roti, kheer / sewai'}
};
export const MEALS=['breakfast','lunch','snacks','dinner'];
export function menuFor(date,overrides={}) {
  const d=new Date(`${date}T12:00:00`);
  if(Number.isNaN(d.getTime()))return null;
  const day=Object.keys(MESS_WEEK)[(d.getDay()+6)%7];
  return {day,items:Object.fromEntries(MEALS.map(m=>[m,overrides[`${day}-${m}`] ?? MESS_WEEK[day][m]]))};
}
