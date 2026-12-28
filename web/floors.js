// Etagen je Karte: Hoehenbereiche und Umrisse (Werte aus dem Open-Source-Projekt the-hideout/tarkov-dev).
// h = [min, max] Hoehe, b = Rechtecke [[x,z],[x,z]] (leer = ganze Karte).
export const FLOORS = {
  'streets-of-tarkov': [
    {n:'2nd Floor',svg:'Second_Floor',tiles:null,ext:[{h:[10,15],b:[]},{h:[5,10],b:[[[-190,222],[-162,237.5]]]}]},
    {n:'3rd Floor',svg:'Third_Floor',tiles:null,ext:[{h:[15,20],b:[]}]},
    {n:'4th Floor',svg:'Fourth_Floor',tiles:null,ext:[{h:[20,25],b:[]}]},
    {n:'5th Floor',svg:'Fifth_Floor',tiles:null,ext:[{h:[25,10000],b:[]}]},
    {n:'Underground',svg:'Underground_Level',tiles:null,ext:[{h:[-10000,-6],b:[]},{h:[-10000,0],b:[[[-13,-16],[28,33]]]},{h:[-10000,2],b:[[[151,344],[275,418]]]}]}],
  'ground-zero': [
    {n:'2nd Floor',svg:'Second_Floor',tiles:'https://assets.tarkov.dev/maps/groundzero/2nd/{z}/{x}/{y}.png',ext:[{h:[28,32.3],b:[]},{h:[26,31],b:[[[98,216],[91,228]]]}]},
    {n:'3rd Floor',svg:'Third_Floor',tiles:'https://assets.tarkov.dev/maps/groundzero/3rd/{z}/{x}/{y}.png',ext:[{h:[32.3,1000],b:[]}]},
    {n:'Garage',svg:'Underground_Level',tiles:'https://assets.tarkov.dev/maps/groundzero/garage/{z}/{x}/{y}.png',ext:[{h:[-1000,21],b:[[[117,-100],[43,190]],[[143,49],[117,80]]]}]}],
  'customs': [
    // Lagerhaus 17: In der Quelle steht bei der 2. Etage 57 statt -73; die 3. Etage desselben Gebaeudes stimmt.
    {n:'2nd Floor',svg:'Second_Floor',tiles:'https://assets.tarkov.dev/maps/customs_26-12-18/2nd/{z}/{x}/{y}.png',ext:[{h:[2.7,6.5],b:[[[243,190],[165,125]],[[116,-83],[72,-170]],[[356,-30],[341,-84]],[[334,-52],[321,-59]],[[589,10],[577,-1]],[[580,-104],[532,-134]],[[625,-120],[599,-139]]]},{h:[5.7,1000],b:[[[580,-104],[532,-134]],[[-199,-90],[-223,-131]],[[239,3],[169,-160]],[[336,-56],[316,-95]],[[584,-46],[556,-92]],[[93,0],[65,-22]]]},{h:[14,15],b:[[[497,-44],[450,-90]]]},{h:[3.9,7.6],b:[[[73,-73],[22,-38]]]},{h:[4.4,6.5],b:[[[119,-57],[100,-42]]]},{h:[4.6,7.9],b:[[[279,-79],[246,-1.4]]]}]},
    {n:'3rd Floor',svg:'Third_Floor',tiles:'https://assets.tarkov.dev/maps/customs_26-12-18/3rd/{z}/{x}/{y}.png',ext:[{h:[5.7,1000],b:[[[243,190],[165,125]]]},{h:[7.7,11.3],b:[[[73,-73],[22,-38]]]},{h:[6.7,11.6],b:[[[126,-64],[88,-35]]]},{h:[8,11.1],b:[[[279,-79],[246,-1.4]]]}]},
    {n:'4th Floor',svg:null,tiles:'https://assets.tarkov.dev/maps/customs_26-12-18/4th/{z}/{x}/{y}.png',ext:[{h:[11.2,54.7],b:[[[279,-79],[246,-1.4]]]}]},
    {n:'Underground',svg:'Underground_Level',tiles:'https://assets.tarkov.dev/maps/customs_26-12-18/underground/{z}/{x}/{y}.png',ext:[{h:[-1000,0.5],b:[[[635,-137],[620,-125]],[[473,-122],[458,-110]],[[314,-173],[308,-184]],[[349,-88],[323,-32]],[[219,-158],[193,-137]],[[122,-61],[88,-40]]]}]}],
  'factory': [
    {n:'2nd Floor',svg:'Second_Floor',tiles:'https://assets.tarkov.dev/maps/factory_v3/2nd/{z}/{x}/{y}.png',ext:[{h:[3,6],b:[]}]},
    {n:'3rd Floor',svg:'Third_Floor',tiles:'https://assets.tarkov.dev/maps/factory_v3/3rd/{z}/{x}/{y}.png',ext:[{h:[6,10000],b:[]}]},
    {n:'Tunnels',svg:'Basement',tiles:'https://assets.tarkov.dev/maps/factory_v3/tunnels/{z}/{x}/{y}.png',ext:[{h:[-10000,-1],b:[]}]}],
  'icebreaker': [
    {n:'Helipad (1)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/1_helipad/{z}/{x}/{y}.png',ext:[{h:[20.8,23.5],b:[]}]},
    {n:'Gym/Canteen (2)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/2_gym_canteen/{z}/{x}/{y}.png',ext:[{h:[23.5,26.4],b:[]}]},
    {n:'Archives (3)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/3_archives/{z}/{x}/{y}.png',ext:[{h:[26.4,29.1],b:[]}]},
    {n:'Conference Room (4)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/4_conference_room/{z}/{x}/{y}.png',ext:[{h:[29.1,31.6],b:[]}]},
    {n:'Cabins (5)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/5_cabins/{z}/{x}/{y}.png',ext:[{h:[31.6,34.4],b:[]}]},
    {n:'Officers\' Deck (6)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/6_officers_deck/{z}/{x}/{y}.png',ext:[{h:[34.4,37.1],b:[]}]},
    {n:'Stairs (blocked) (7)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/7_stairs_blocked/{z}/{x}/{y}.png',ext:[{h:[37.1,39.8],b:[]}]},
    {n:'Bridge (8)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/8_bridge/{z}/{x}/{y}.png',ext:[{h:[39.8,43],b:[]}]},
    {n:'Bridge Roof (9)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/9_bridge_roof/{z}/{x}/{y}.png',ext:[{h:[43,10000],b:[]}]},
    {n:'Engine Room (-3)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/-3_engine_room/{z}/{x}/{y}.png',ext:[{h:[-100,12.9],b:[]}]},
    {n:'Fuel Pumps (-2)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/-2_fuel_pumps/{z}/{x}/{y}.png',ext:[{h:[5.7,15.6],b:[]}]},
    {n:'Storage/Security (-1)',svg:null,tiles:'https://maps.tarkov.dev/icebreaker/-1_storage_security/{z}/{x}/{y}.png',ext:[{h:[15.6,18.2],b:[]}]}],
  'interchange': [
    {n:'2nd Floor',svg:'First_Floor',tiles:null,ext:[{h:[25,34],b:[[[120,218],[-222,-327]]]}]},
    {n:'3rd Floor',svg:'Second_Floor',tiles:null,ext:[{h:[34,1000],b:[[[120,218],[-222,-327]]]}]}],
  'the-lab': [
    {n:'Second Level',svg:null,tiles:'https://assets.tarkov.dev/maps/labs_v4/2nd/{z}/{x}/{y}.png',ext:[{h:[3,10000],b:[[[-101,-422],[-271,-270]]]}]},
    {n:'Technical',svg:null,tiles:'https://assets.tarkov.dev/maps/labs_v4/technical/{z}/{x}/{y}.png',ext:[{h:[-10000,-0.9],b:[]}]}],
  'reserve': [
    {n:'2nd Floor',svg:null,tiles:'https://assets.tarkov.dev/maps/reserve/2nd/{z}/{x}/{y}.png',ext:[{h:[22.1,25.7],b:[[[1,164],[-17,199]]]},{h:[-3.5,-0.64],b:[[[-77,26],[-177,106]],[[62,59],[51,108]]]},{h:[-3.5,-0.64],b:[[[-104,-37],[-177,5]]]},{h:[-3.9,-0.6],b:[[[-47,-47],[-85,-18]]]},{h:[-4.3,-2.2],b:[[[-19.91,-13],[-78,39]]]},{h:[-3.8,-1.1],b:[[[99,-50],[-2,7]]]},{h:[-1.9,11.3],b:[[[191,-175],[137,-120]]]},{h:[1,8],b:[[[-109,-156],[-119,-147]],[[289,-92],[299,-82]],[[3,-210],[-7,-200]],[[195,-260],[185,-250]],[[276,17],[266,27]]]},{h:[-4.1,-1.2],b:[[[-128,-139],[-146,-120]]]}]},
    {n:'3rd Floor',svg:null,tiles:'https://assets.tarkov.dev/maps/reserve/3rd/{z}/{x}/{y}.png',ext:[{h:[25.7,29.3],b:[[[1,164],[-17,199]]]},{h:[-0.64,2.23],b:[[[-77,26],[-177,106]]]},{h:[-0.64,2.23],b:[[[-104,-37],[-177,5]]]},{h:[-0.6,10],b:[[[-47,-47],[-85,-18]]]},{h:[-2.2,2.14],b:[[[-19.91,-13],[-78,39]]]},{h:[-1.1,1.6],b:[[[99,-50],[-2,7]]]}]},
    {n:'4th Floor',svg:null,tiles:'https://assets.tarkov.dev/maps/reserve/4th/{z}/{x}/{y}.png',ext:[{h:[29.3,36],b:[[[1,164],[-17,199]]]},{h:[2.23,5],b:[[[-77,26],[-177,106]]]},{h:[2.15,6.6],b:[[[-19.91,-13],[-78,39]]]},{h:[1.6,4.7],b:[[[99,-50],[-2,7]]]}]},
    {n:'5th Floor',svg:null,tiles:'https://assets.tarkov.dev/maps/reserve/5th/{z}/{x}/{y}.png',ext:[{h:[5,9.5],b:[[[-77,26],[-177,106]]]}]},
    {n:'Bunkers',svg:'Bunkers',tiles:'https://assets.tarkov.dev/maps/reserve/bunkers/{z}/{x}/{y}.png',ext:[{h:[-10000,-7.27],b:[[[128,-208],[18,-33]],[[-46,-42],[-176,127]]]},{h:[-10000,-12],b:[[[-40,124],[-124,189]]]},{h:[-10000,18],b:[[[23,173],[-65,189]]]},{h:[-7.27,-3.2],b:[[[74,-196],[19,-149]]]},{h:[-11,-4.6],b:[[[-246,-79],[-274,-53]],[[238,-26],[126,45]]]}]}],
  'shoreline': [
    // Nur das Resort hat diese Etagen; ohne Umriss gaelten auch die Huegel im Norden als 2. Etage.
    {n:'2nd Floor',svg:'Second_Floor',tiles:null,ext:[{h:[-1,2],b:[[[-136,-60],[-368,-165]]]}]},
    {n:'3rd Floor',svg:'Third_Floor',tiles:null,ext:[{h:[2,1000],b:[[[-136,-60],[-368,-165]]]}]},
    {n:'Underground',svg:'Underground_Level',tiles:null,ext:[{h:[-1000,-5],b:[[[-137,-68],[-237,-104]],[[-234,-134],[-268,-163]]]}]}],
};
