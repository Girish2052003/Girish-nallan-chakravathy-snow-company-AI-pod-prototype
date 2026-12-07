'use strict';
// Engineering quantities from the public PM-01 / HM-FARM descriptions. These
// channel names and canonical units are a fixture contract, not vendor addresses.
const VERSION='snow-meter-quantities-1';
const ELECTRICAL={
  power:{unit:'kW',min:0},energy:{unit:'kWh',min:0},
  apparentPower:{unit:'kVA',min:0},powerFactor:{unit:'1',min:-1,max:1},
  voltage:{unit:'V',min:0,channels:['L1','L2','L3']},
  current:{unit:'A',min:0,channels:['L1','L2','L3','N']}
};
const HEAT={
  power:{unit:'kWth',min:0},energy:{unit:'kWhth',min:0},
  flow:{unit:'m3/h',min:0},
  supplyTemperature:{unit:'Cel',min:-273.15},returnTemperature:{unit:'Cel',min:-273.15}
};
function descriptor(id,profile,quantity,channel){
  const d=id==='PM-01'?ELECTRICAL[quantity]:id==='HM-FARM'&&profile==='P40'?HEAT[quantity]:null;
  if(!d||(d.channels?!d.channels.includes(channel):channel!=null))return null;
  return d;
}
function validValue(d,value){return !!d&&Number.isFinite(value)&&value>=d.min&&(d.max===undefined||value<=d.max);}
module.exports={VERSION,ELECTRICAL,HEAT,descriptor,validValue};
