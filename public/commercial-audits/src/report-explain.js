(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PoolReportExplain = api;
})(typeof window !== 'undefined' ? window : null, function () {
  // Plain-English explanations printed in the client report, so a site manager
  // without pool-plant training can see why each check matters.

  const lights = {
    red: {
      name: 'Red', title: 'Priority action',
      means: 'We found something that needs prompt management attention.',
      next: 'Review the finding with the person responsible for the pool as soon as possible, decide on interim controls under your risk assessment, and agree who will fix it and by when.'
    },
    amber: {
      name: 'Amber', title: 'Planned improvement',
      means: 'The pool is operating, but something should be improved or checked.',
      next: 'Plan the work into your maintenance schedule or next service visit, and keep a record of when it is done.'
    },
    green: {
      name: 'Green', title: 'Acceptable at visit',
      means: 'Nothing of concern was recorded for this check on the day.',
      next: 'Keep your current routine and records going.'
    },
    ni: {
      name: 'Grey', title: 'Not inspected or not applicable',
      means: 'This check was not looked at on this visit, or it does not apply to this site.',
      next: 'Grey is not a pass. Ask us to include it next time if it applies to your pool.'
    }
  };

  const sections = {
    'mgmt-docs': 'The written procedures and training that tell staff how to run the pool safely every day and what to do in an emergency.',
    'facility-access': 'The pool hall and changing areas as bathers and staff experience them: supervision, rescue equipment, floors, signs and welfare.',
    'fire-safety': 'How people get out safely if there is a fire, and whether the alarm and evacuation arrangements work.',
    'water-chemistry': 'Whether the water is being kept clean, clear and safe to swim in, and whether the testing behind that is reliable.',
    'chem-handling': 'How pool chemicals are stored, dosed and handled, so staff are protected and chemicals cannot mix by accident.',
    'plant-mechanical': 'The pumps, filters, air handling and heating that keep water and air in good condition.',
    'structural-elec': 'The visible condition of the pool structure, electrics and lighting.',
    'maintenance-records': 'Whether servicing and instrument checks are planned and written down.'
  };

  const items = {
    'nop-present': 'The Normal Operating Procedures tell staff how the pool is run day to day. If they are missing or out of date, staff may work in different, unsafe ways.',
    'eap-present': 'The Emergency Action Plan tells staff exactly what to do in an emergency, such as a casualty in the water, a chemical leak or a fire.',
    'psop-present': 'Together, the NOP and EAP make up the Pool Safety Operating Procedures: the core safety document for the pool.',
    'staff-training': 'Lifeguards and plant operators need current training so they can respond quickly and handle plant and chemicals safely.',
    'emergency-drills': 'Practising emergencies shows whether the plan works and keeps staff confident in their roles.',
    safeguarding: 'Children and vulnerable people use pools; clear safeguarding arrangements protect them and the staff who work with them.',
    'signage-depth': 'Clear depth markings help bathers avoid diving or jumping into shallow water, one of the most serious pool injuries.',
    'supervision-zones': 'Defined zones make sure every part of the water is watched by someone at all times.',
    'slip-trip-hazards': 'Wet floors are the most common cause of injury around pools.',
    'changing-welfare': 'Clean, well-kept changing areas reduce the risk of slips and infections and affect how users see the site.',
    accessibility: 'Hoists and accessible routes let disabled users use the pool safely and with dignity.',
    'rescue-equipment': 'Poles, throw lines and spinal boards must be in place and ready, because a rescue happens in seconds.',
    'emergency-comms': 'Staff must be able to call for help straight away from the poolside.',
    'fire-exits': 'Blocked or locked exits can trap people during a fire or other emergency.',
    'fire-alarms': 'A tested alarm gives everyone the earliest possible warning to leave.',
    'evacuation-plan': 'Staff need to know how to get wet, barefoot and lightly dressed bathers out of the building quickly and keep them warm.',
    'testing-logs': 'Regular, recorded water tests are the main evidence that the water is being kept safe for swimmers.',
    'ph-level': 'pH controls how well chlorine works and how comfortable the water feels on skin and eyes. Too high and disinfection weakens; too low and the water becomes corrosive.',
    'free-chlorine': 'Free chlorine is the active disinfectant that kills germs. Too little lets bacteria survive; too much irritates skin and eyes.',
    'combined-chlorine': 'Combined chlorine forms when chlorine reacts with sweat and urine. High levels cause the familiar "pool smell", sore eyes and poorer air quality.',
    'temp-water': 'Water temperature affects bather comfort and how quickly germs grow and chlorine is used up.',
    'testing-method': 'An accurate, suitable test method gives results you can trust when making dosing decisions.',
    'dosing-automation': 'Automatic dosing keeps chemical levels steady, but the controller can drift, so it must be checked against manual tests.',
    'coshh-sds': 'Safety data sheets and COSHH assessments tell staff the hazards of each chemical and how to handle them safely.',
    'ppe-available': 'Gloves, goggles and other protective equipment protect staff from burns and splashes when handling chemicals.',
    bunding: 'A bund is a container around chemical tanks that holds any leak, preventing spills from spreading or reaching drains.',
    segregation: 'Acid and chlorine must never mix: together they release toxic chlorine gas. Keeping them apart prevents this.',
    'storage-sealed': 'Sealed, labelled and sound containers prevent leaks, fumes and accidental mixing.',
    respirators: 'Where the chemical risk assessment calls for breathing protection, it must be the right type, in date and with trained users.',
    'circulation-flow': 'Water must pass through the filters and treatment often enough (the "turnover") to keep the whole pool clean.',
    'filtration-backwash': 'Filters remove dirt and some germs. Backwashing cleans them; if it is not done correctly the water quality drops.',
    'suction-entrapment': 'Strong suction at outlets can trap hair, limbs or bodies underwater. Secure covers and protective design prevent this.',
    'ahu-fans': 'The air handling unit removes moist, chemical-laden air from the pool hall. If it fails, air quality and the building fabric suffer.',
    'ahu-filters': 'Clean air filters keep the air handling unit working efficiently and the air in the pool hall fresh.',
    'pressure-gauges': 'Filter pressure readings show when filters need cleaning; faulty gauges hide problems.',
    'heating-system': 'Reliable, efficient heating keeps bathers comfortable and controls energy costs.',
    'shell-liner': 'Cracks, loose tiles or a damaged liner can cut feet, leak water and get worse if not repaired.',
    'elec-safety': 'Water and electricity are a dangerous mix; working RCD protection cuts the power fast if a fault occurs.',
    'pool-lighting': 'Good lighting lets lifeguards see the whole pool, including the bottom, and helps bathers move safely.',
    'ppm-records': 'A planned maintenance schedule catches wear before it becomes a breakdown or a safety issue.',
    calibration: 'Instruments used to make water-treatment decisions must be checked regularly, or the readings cannot be trusted.'
  };

  const glossary = [
    ['AHU', 'Air handling unit. The plant that ventilates, heats and dehumidifies the pool hall air.'],
    ['Backwash', 'Running water backwards through a filter to flush out trapped dirt.'],
    ['Bather load', 'The number of people using the pool. More bathers means more pollution for the treatment to remove.'],
    ['Bund', 'A sealed container or wall around chemical storage that holds any leak.'],
    ['Combined chlorine', 'Chlorine that has reacted with pollution from bathers. Causes the "pool smell" and irritation.'],
    ['COSHH', 'Control of Substances Hazardous to Health: the law and assessments covering chemicals at work.'],
    ['DPD', 'The reagent used in the common test for chlorine levels.'],
    ['EAP', 'Emergency Action Plan: what staff do in an emergency.'],
    ['Free chlorine', 'The active disinfectant in the water that kills germs.'],
    ['HSE', 'Health and Safety Executive, the regulator for workplace health and safety in Great Britain.'],
    ['NOP', 'Normal Operating Procedures: how the pool is run day to day.'],
    ['pH', 'How acidic or alkaline the water is. It controls how well chlorine works.'],
    ['Photometer', 'An electronic meter that reads water-test colours more accurately than the eye.'],
    ['PPE', 'Personal protective equipment, such as gloves, goggles and aprons.'],
    ['PPM', 'Planned preventative maintenance: servicing on a schedule, before things fail.'],
    ['PSOP', 'Pool Safety Operating Procedures: the NOP and EAP together.'],
    ['PWTAG', 'Pool Water Treatment Advisory Group, which publishes the UK Code of Practice for pool water.'],
    ['RCD', 'Residual current device: a safety switch that cuts electricity quickly if there is a fault.'],
    ['SDS', 'Safety data sheet: the supplier\'s hazard and handling information for a chemical.'],
    ['Turnover', 'The time taken for the full pool volume to pass through the filters and treatment.']
  ];

  const howToRead = [
    ['Start with the summary', 'The executive summary gives the overall rating, why we visited and the main things we found.'],
    ['Check the traffic lights', 'The scorecard shows each area of the pool in one colour, taken from its most serious finding.'],
    ['Act on red, then amber', 'The action register lists every red and amber finding with the recommended action, owner and date.'],
    ['Use the detail when you need it', 'The findings pages explain why each check matters, what we recorded and where the guidance comes from.']
  ];

  function forItem(sectionId, itemId) {
    return items[itemId] || sections[sectionId] || '';
  }

  function light(key) {
    return lights[key === 'na' || key === 'none' ? 'ni' : key] || lights.ni;
  }

  return { lights, sections, items, glossary, howToRead, forItem, light };
});
