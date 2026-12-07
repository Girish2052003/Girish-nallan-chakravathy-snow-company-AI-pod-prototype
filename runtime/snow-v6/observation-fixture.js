'use strict';
// Fictional nominal observations for the offline demonstration. These are not
// an as-built device inventory, certified setpoints or fabricated sensor reads.
const {POINTS}=require('./alarm-observations');
const {step}=require('./model');
const NOMINAL=Object.freeze({
  pm01_supply_live:true,incomer_trip:false,busway_a_live:true,busway_b_live:true,
  ups_on_battery:false,ups_output_live:true,server_trip:false,bms_available:true,
  protective_earth_present:true,touch_hazard:false,intrusion_armed:false,intrusion_triggered:false,
  fire_alarm:false,fire_confirmed:false,gas_released:false,suppression_cylinder_discharged:false,
  branch_trip:false,ups_bypass:false,server_single_feed:false,bms_on_battery:false,
  fire_panel_on_battery:false,fire_panel_present:true,wan_fibre_available:true,
  supply_fan_failed:false,fan_powered:true,fan_speed_signal_present:true,ash_mode:false,storm_mode:false,
  coolant_low:false,cdu_pump_fault:false,dry_cooler_fans_failed:false,dry_cooler_powered:true,
  pcp_available:true,leak_detected:false,rack_inlet_c:25,server_room_c:25,tcs_supply_c:45,
  glycol_supply_c:20,supply_air_m3h:26000,server_air_need_m3h:24000,coolant_flow_l_min:263,
  glycol_flow_l_min:272,transformer_load_pct:70,pdu_phase_max_a:20,intake_dp_pa:100,
  servers_capped_count:0,cdus_running:2,ircs_failed:0,ircs_running:3,glycol_pumps_running:2,
  source_offline_count:0,asd_level:'CLEAR',noc_reporting_transport:'FIBRE'
});
function nominalEvents(profile,at,overrides={}){
  return Object.entries({...NOMINAL,...overrides}).filter(([point])=>POINTS[point]?.profiles.includes(profile))
    .map(([point,value])=>({kind:'observation',point,value,at,observedAt:at,quality:'SIMULATED',unit:POINTS[point].unit}));
}
function applyNominal(model,at=model.now,overrides={}){return nominalEvents(model.profile,at,overrides).reduce(step,model);}
module.exports={NOMINAL,nominalEvents,applyNominal};
