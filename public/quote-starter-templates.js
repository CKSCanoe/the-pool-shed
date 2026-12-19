/* Pool Shed v1.176.0 — Built-in starter templates for Quote Studio.
   "New pool build" is a complete customer brochure for an in-ground pool: cover, letter, about, the full
   specification as choice groups, layout, build stages, what is and is not included, questions, terms,
   investment and signing. Prices are left for you to set ("Make it yours" copies it into your own templates);
   nothing here is a real price. Starter templates cannot be deleted or changed, only used or copied. */
(function(global){
  'use strict';
  var n = 0, ns = 'STARTER';
  function id(prefix){ n += 1; return prefix + '-' + ns + '-' + String(n).padStart(3, '0'); }
  function choice(title, description, benefits, extra){
    return Object.assign({ id: id('OPT'), kind: 'custom', productId: '', skuSnapshot: '', supplierSkuSnapshot: '', supplierSnapshot: '', title: title,
      subtitle: '', description: description, qty: 1, unitPrice: 0, costSnapshot: 0, vatRate: 20, selected: false, visible: true, recommended: false,
      badge: '', benefits: benefits || [], image: '', brochure: '', componentSnapshot: [] }, extra || {});
  }
  function group(title, intro, rule, options, extra){
    return Object.assign({ id: id('SEC'), title: title, eyebrow: rule === 'locked' ? 'Included as standard' : rule === 'multi' || rule === 'optional' ? 'Add to your pool' : 'Your specification', intro: intro, rule: rule, priceMode: rule === 'locked' ? 'included' : 'full', layout: 'cards',
      visible: true, required: rule === 'single', questions: true, showSummary: true, columns: options.length >= 3 ? 3 : 2,
      style: { columns: options.length >= 3 ? 3 : 2, width: 'standard', radius: 14, spacing: 18, align: 'left' }, blocks: [], options: options }, extra || {});
  }
  function page(type, title, settings){ return { id: id('PAGE'), type: type, title: title, visible: true, order: 0, settings: settings || {} }; }

  // v1.175 Real equipment from three suppliers. Supplier names (Certikin, Golden Coast, Lighthouse Pools) are kept in
  // the staff-only supplierSnapshot; customers see the maker and range. catalogueSku links a choice to the Product Hub
  // item with that supplier code when a quote is made from the template, so it takes the catalogue price and cost and
  // flows on to the sales order and purchase order. models is a staff note of the sizes to pick from. No prices here.
  var LH = 'Lighthouse Pools', GC = 'Golden Coast';
  function HEAT_PUMPS(){
    return [
      choice('I-PAC PRO inverter heat pump', 'An inverter heat pump built to heat the pool all year round, with the air blown out of the side.', ['Heats all year round', 'Inverter: quiet and economical', 'Single or three phase'], { selected: true, recommended: true, catalogueSku: 'IPRO16A', supplierSnapshot: 'Certikin', models: 'IPRO10A · IPRO16A · IPRO22A · IPRO28A (1ph) · IPRO22B · IPRO28B · IPRO36B (3ph)',
        compare: 'Season: All year round\nAir out: From the side\nPower: Single or three phase' }),
      choice('I-PAC inverter heat pump', 'An inverter heat pump for a long summer season, from spring to autumn, with the air blown out of the side.', ['Spring to autumn swimming', 'Inverter: quiet and economical'], { catalogueSku: 'IPT16ALX', supplierSnapshot: 'Certikin', models: 'IPT8ALX · IPT12ALX · IPT16ALX · IPT22ALX (1ph); remote control kit IPTCONTROLKIT',
        compare: 'Season: Spring to autumn\nAir out: From the side\nPower: Single phase' }),
      choice('V-PAC inverter heat pump', 'The same long-season heat pump with the air blown straight up instead of across the garden.', ['Air goes up, not across the garden', 'Inverter: quiet and economical'], { catalogueSku: 'VPT16ALX', supplierSnapshot: 'Certikin', models: 'VPT12ALX · VPT16ALX · VPT22ALX (1ph); winter covers WDCVPT1 (12/16), WDCVPT2 (22)',
        compare: 'Season: Spring to autumn\nAir out: Straight up\nPower: Single phase' }),
      choice('Fairland X20 full-inverter heat pump', 'A full-inverter heat pump with Fairland\'s TurboSilence control for quiet running, and a Booster mode that adds about a fifth more heat when you want the pool warm fast.', ['TurboSilence: very quiet', 'Booster mode for a fast warm-up', 'From 14 to 40 kW'], { supplierSnapshot: GC, models: 'X20-14 14 kW · X20-16 16 kW · X20-18 18.5 kW · X20-22 22 kW · X20-26 26.5 kW (1ph or T 3ph) · X20-32 32 kW (1ph or T) · X20-40T 40 kW 3ph',
        compare: 'Season: All year round\nQuiet: TurboSilence control\nExtras: Booster mode\nSizes: 14 to 40 kW' }),
      choice('Fairland InverX heat pump with WiFi', 'A quiet full-inverter heat pump with a touch screen and built-in WiFi, so you can check and set the pool temperature from your phone. Air out of the side or straight up.', ['Control from your phone', 'Touch screen', 'Side or top air outlet'], { supplierSnapshot: GC, models: 'Horizontal: IXR46-WSL 14 kW · IXR56 18 kW · IXR66 22 kW · IXR80 27.5 kW (1ph or T) · IXR110T 35 kW. Vertical: IXR46V 14.5 kW · IXR56V 18 kW · IXR66V 23 kW · IXR80V 27.5 kW (1ph or T). Large pools: InverX Jumbo JBR150T 60 kW, JBR300T 120 kW',
        compare: 'Season: All year round\nControl: Touch screen and phone app (WiFi built in)\nAir out: From the side or straight up\nSizes: About 11 to 35 kW' }),
      choice('Polytropic Master Inverter heat pump', 'An inverter heat pump with Boost, quiet Eco-silence and Smart modes, watched remotely over 4G and covered for five years, parts and labour.', ['Five-year parts and labour warranty', 'Remote monitoring', 'Boost, Eco-silence and Smart modes'], { supplierSnapshot: LH, models: 'Polytropic Master Inverter range (sizes from the Polytropic brochure); POLYCONNECT remote control; Polysolar solar PV kit can power it',
        compare: 'Season: All year round\nWarranty: 5 years parts and labour\nControl: Remote monitoring over 4G\nExtras: Can run from Polysolar solar panels' }),
      choice('Polytropic Ottimo compact heat pump', 'A compact Polytropic inverter heat pump that blows the air straight up: made for tight spaces. Five years parts and labour.', ['Made for tight spaces', 'Five-year parts and labour warranty'], { supplierSnapshot: LH, models: 'Polytropic Ottimo range (sizes from the Polytropic brochure)',
        compare: 'Season: All year round\nWarranty: 5 years parts and labour\nAir out: Straight up\nSize: Compact' }),
      choice('HeatForm inverter heat pump', 'An inverter heat pump built with Polytropic, with Boost, Smart and Silent modes, working down to minus 3 °C and controlled from your phone. Three years parts and labour.', ['Works down to -3 °C', 'Phone control', 'Three-year parts and labour warranty'], { supplierSnapshot: LH, models: 'HeatForm Inverter range (R32): sizes from the HeatForm leaflet',
        compare: 'Season: Down to -3 °C\nWarranty: 3 years parts and labour\nControl: Phone app' })
    ];
  }
  function WATER_CARE(){
    return [
      choice('Variable-speed pump', 'An Aquaspeed ECO-V pump that runs slowly and quietly most of the day and only speeds up when it needs to, using far less electricity than a fixed-speed pump.', ['Much lower electricity use', 'Quieter plant room'], { catalogueSku: 'AQP100ECO-V', supplierSnapshot: 'Certikin', models: 'AQP100ECO-V 1 HP · AQP150ECO-V 1.5 HP' }),
      choice('HF Ultimate variable-speed pump', 'A German-made variable-speed pump by Speck, with a large leaf basket and an easy-open lid. Three-year warranty.', ['Made in Germany', 'Three-year warranty'], { supplierSnapshot: LH, models: 'HF Ultimate 1.5 HP variable speed (also 0.5 to 2 HP single speed)' }),
      choice('UV-C water treatment', 'An H.R UV-C unit in the plant room: the water passes a UV-C lamp that kills bacteria and algae, so the pool needs much less chlorine.', ['Much less chlorine', 'Kinder to skin and eyes'], { catalogueSku: 'HR-55-UK', supplierSnapshot: 'Certikin', models: 'HR-30-UK (30 m³) · HR-55-UK (55 m³) · HR-110-UK (110 m³)' }),
      choice('Quantum photocatalytic steriliser', 'A photocatalytic Elecro Quantum unit: a stronger treatment than UV alone, so the pool needs even less chlorine. It shows how long the lamp has left.', ['Even less chlorine', 'Shows lamp life left'], { catalogueSku: 'Q-65-UK', supplierSnapshot: 'Certikin', models: 'Q-35-UK · Q-65-UK · Q-130-UK; QP- models add an intelligent dosing pump' }),
      choice('Aquacrystal salt chlorinator', 'Makes chlorine from a little salt in the water, so there is no chlorine to buy, store or handle.', ['No chlorine to handle', 'Softer-feeling water'], { catalogueSku: 'ACS16', supplierSnapshot: 'Certikin', models: 'ACS16 (up to 65 m³) · ACS26 (90 m³) · ACS36 (120 m³)' }),
      choice('Bayrol Automatic Salt chlorinator', 'A Bayrol salt chlorinator that adjusts the chlorine itself, checked and set from the Bayrol app.', ['Chlorine adjusts itself', 'Bayrol app'], { supplierSnapshot: LH, models: 'Bayrol Automatic Salt (cell size to suit the pool)' }),
      choice('Bayrol automatic pH and chlorine dosing', 'Measures the water and doses pH and chlorine automatically, so the water stays balanced without testing by hand. Checked from the Bayrol app.', ['Water balanced for you', 'Bayrol app'], { supplierSnapshot: LH, models: 'Bayrol Automatic pH/Cl (or Automatic pH for pH only)' }),
      choice('Waterco MultiCyclone pre-filter', 'Spins out most of the dirt before it reaches the filter, so the filter stays cleaner and needs backwashing far less often, which saves water.', ['Far fewer backwashes', 'Saves water'], { supplierSnapshot: LH, models: 'Waterco MultiCyclone (size to suit the pump flow)' })
    ];
  }

  function poolBuild(){
    n = 0; ns = 'STARTER';
    var sections = [
      group('Pool construction', 'How the pool shell is built. Each method gives a strong, watertight pool; they differ in finish options, shape freedom and build time.', 'single', [
        choice('Block and render with liner', 'Reinforced blockwork walls on a concrete base, rendered smooth and finished with a made-to-measure liner.', ['Proven, durable structure', 'Any rectangular or freeform size', 'Liner can be renewed in years to come'], { selected: true, recommended: true, badge: 'Most chosen' }),
        choice('Insulated panel system', 'Insulated structural panels set on a concrete base, then lined. Quicker on site and keeps heat in. We use HeatForm panels, made in Devon from recycled plastic bottles.', ['Faster build programme', 'Built-in insulation saves heating', 'Precise, square finish'], { supplierSnapshot: LH, models: 'HeatForm Panel Pool: wall height 1.2 m or 1.5 m, any length and width' }),
        choice('Reinforced concrete, tiled', 'Sprayed or poured reinforced concrete shell, tanked and fully tiled for a lifetime finish.', ['Complete shape freedom', 'Tiled finish lasts for decades', 'Ideal for infinity edges and features'])
      ]),
      group('Interior finish', 'The surface you see and feel. Pick the look you want; we show you samples before we order.', 'single', [
        choice('Reinforced vinyl liner', 'A heavy-duty, textured liner in your choice of colour, welded on site for a tailored fit.', ['Soft, non-slip feel', 'Wide range of colours', 'Most cost-effective finish'], { selected: true }),
        choice('Full mosaic tiles', 'Glass or porcelain mosaic throughout, with feature bands and step markers.', ['Luxurious, timeless look', 'Very hard-wearing', 'Feature patterns possible'], { recommended: true }),
        choice('Quartz aggregate finish', 'A polished stone-and-quartz render that gives the water a deep, natural colour.', ['Natural, sparkling water colour', 'Smooth and durable', 'Seamless finish'])
      ]),
      group('Steps and features', 'Choose how you get in and where you relax. Pick as many as you like.', 'multi', [
        choice('Corner steps', 'Tiled or lined steps tucked into a corner, keeping the most swimming length.', ['Space efficient', 'Easy entry'], { selected: true }),
        choice('Full-width steps', 'Wide steps across the shallow end; a natural place to sit and play.', ['Grand entrance', 'Great for children']),
        choice('Sun ledge', 'A shallow ledge for loungers, paddling and sitting in the sun.', ['Perfect for families', 'Room for in-pool loungers']),
        choice('Bench seat', 'A built-in seat along the wall for relaxing in the water.', ['Comfortable', 'Pairs well with massage jets'])
      ]),
      group('Filtration and water care', 'Clear, healthy water with as little effort as possible.', 'single', [
        choice('Sand filter with chlorine dosing', 'A reliable sand filter and a controlled chlorine feeder.', ['Simple and dependable', 'Low cost to run'], { selected: true }),
        choice('Glass media filter with salt chlorinator', 'Finer filtration and chlorine made from salt, so no handling of chlorine.', ['Softer-feeling water', 'Less chemical handling', 'Finer filtration'], { recommended: true, badge: 'Recommended' }),
        choice('UV with automatic pH and chlorine control', 'UV treatment plus automatic dosing that keeps the water balanced for you.', ['Lowest chlorine levels', 'Water balanced automatically', 'Ideal for sensitive skin'])
      ]),
      group('Water care and energy upgrades', 'Add to the filtration above: less chlorine, less work and lower running costs. Pick as many as you like.', 'multi', WATER_CARE()),
      group('Heating', 'How the pool is warmed. Choose one and the proposal shows the heaters to choose from; we size it to your pool, location and how you use it.', 'single', [
        choice('Heat pump', 'Takes warmth from the air and puts it into the pool: the lowest running cost and a long swimming season.', ['Lowest running cost', 'Long swimming season'], { selected: true, recommended: true, badge: 'Most chosen', tier: 'heat-pump' }),
        choice('Electric heater', 'A compact heater in the plant room. Simple to fit; best for small pools, plunge pools and spas.', ['Small and simple', 'Heats any time of year'], { tier: 'heat-electric' }),
        choice('Gas boiler', 'Fast, powerful heating that warms the pool quickly whatever the weather.', ['Fastest heat-up', 'Works in any season'], { tier: 'heat-gas' }),
        choice('No heating', 'Leave heating out for now; we can allow for it later.', ['Lowest build cost'])
      ], { pricedBelow: true, columns: 4, style: { columns: 4, width: 'wide', radius: 14, spacing: 18, align: 'left' } }),
      group('Your heat pump', 'Every heat pump here is an inverter: it speeds up to heat the pool and slows right down to hold the temperature, quietly and cheaply. We size it to your pool after the survey.', 'single', HEAT_PUMPS(), { eyebrow: 'Your heating', when: 'heat-pump' }),
      group('Your electric heater', 'Sized to your pool after the survey.', 'single', [
        choice('Elecro electric heater with touch screen', 'A compact Elecro heater in the plant room with a touch-screen thermostat.', ['Touch-screen control', 'From 3 to 24 kW', 'Single or three phase'], { selected: true, catalogueSku: 'HEOCDV12', supplierSnapshot: 'Certikin', models: 'HEOCD13 3 kW 1ph · HEOCD14 4.5 kW 1ph · HEOCD16 6 kW 1ph · HEOCDV6 6 kW 1/3ph · HEOCD19 9 kW 1ph · HEOCDV9 9 kW 1/3ph · HEOCDV12 12 kW 1/3ph · HEOCD315 15 kW 3ph · HEOCD318 18 kW 3ph · HEOCD324 24 kW 3ph' }),
        choice('Pahlen electric heater, titanium elements', 'A heater with titanium elements for salt water, and a built-in thermostat, high-limit safety stat and pressure switch.', ['Suits salt water', 'Built-in thermostat and safety stat', 'From 3 to 18 kW'], { supplierSnapshot: GC, models: 'Pahlen titanium 3 / 6 kW (1 or 3 phase) · 9 / 12 / 15 / 18 kW (3 phase)' }),
        choice('Pahlen electric heater, Incoloy elements', 'A Pahlen heater with Incoloy elements for fresh-water pools, with a built-in thermostat, high-limit safety stat and pressure switch.', ['For fresh water', 'Built-in thermostat and safety stat', '3, 6 or 9 kW'], { supplierSnapshot: GC, models: 'Pahlen Incoloy 3 / 6 kW (1 or 3 phase) · 9 kW (3 phase)' })
      ], { eyebrow: 'Your heating', when: 'heat-electric' }),
      group('Your gas heating', 'Your boiler heats the pool through a heat exchanger in the plant room.', 'single', [
        choice('New gas boiler with a heat exchanger', 'A dedicated boiler for the pool, connected through a titanium heat exchanger.', ['Fastest heat-up', 'Pool has its own boiler'], { selected: true }),
        choice('Heat exchanger on your existing boiler', 'If your boiler has the spare capacity, we connect the pool to it through a titanium heat exchanger.', ['Uses the boiler you have', 'Lower build cost'])
      ], { eyebrow: 'Your heating', when: 'heat-gas' }),
      coverTypeGroup(true)
    ].concat(coverGroups(), [
      group('Lighting', 'Underwater lights bring the pool to life after dark. Prices are for two lights; larger pools may need more.', 'single', [
        choice('White LED lights', 'Two bright, efficient mini LED lights with white face plates.', ['Crisp, clear light', 'Long life'], { selected: true, qty: 2, catalogueSku: 'IG0502WPR', supplierSnapshot: 'Certikin', models: 'IG0502WPR white face plate · IG0502WIR stainless-look face plate' }),
        choice('Colour-changing LED lights', 'Two colour-changing PU9 LED lights, each set in its own niche in the pool wall, with colours and scenes.', ['Set the mood', 'Built into the pool wall'], { recommended: true, qty: 2, catalogueSku: 'PU9SCL', supplierSnapshot: 'Certikin', models: 'PU9SCL for a lined pool · PU9SCC for a concrete pool' }),
        choice('PAL TREO colour LED lights with app control', 'Two PAL TREO colour LED lights, run from a remote or your phone, with cover rings in white, black, grey, cream or polished stainless steel.', ['App and remote control', 'Choice of cover ring', 'Mini, Max or XL sizes'], { qty: 2, supplierSnapshot: LH, models: 'PAL TREO Mini · TREO Max · TREO XL (fits PAR56 niches with an adaptor); 1 or 2 zone transformer' })
      ]),
      group('Control and automation', 'Run the pool from your phone, wherever you are.', 'optional', [
        choice('App-controlled pool automation', 'Control pump, heating, lights and cover from one app, with alerts if anything needs attention.', ['Control from anywhere', 'Schedules and alerts', 'Lower running costs']),
        choice('Bayrol Pool Manager automation', 'Measures and doses pH and chlorine for you, and runs the pump, heating and lights from one controller.', ['Water care and plant in one', 'pH and chlorine kept right', 'Made by a water care specialist'], { supplierSnapshot: LH, models: 'Bayrol Pool Manager (pH and Redox) · Pool Manager PRO (pH and free chlorine)' })
      ]),
      group('Coping and surround', 'The edge of the pool and the paving around it set the whole look of the garden.', 'single', [
        choice('Natural stone coping', 'Sawn natural stone around the pool edge, matched to your paving.', ['Timeless natural look', 'Comfortable underfoot'], { selected: true }),
        choice('Porcelain coping and paving', 'Matching porcelain coping and paving: stain-resistant and easy to clean.', ['Low maintenance', 'Modern, consistent finish'], { recommended: true })
      ]),
      group('Extras', 'Add the finishing touches. Pick as many as you like.', 'multi', [
        choice('Counter-current swim jet', 'Swim against a current without turning, in a pool of any length.', ['Endless swimming', 'Great for fitness']),
        choice('HeatForm Velocity swim jet', 'A powerful swim current from a large propeller in the pool, with ten speed settings on a waterproof remote. It runs on an ordinary single-phase supply, and can hide behind a tiled panel in the pool wall. Anthracite or light grey.', ['Ten speeds from a waterproof remote', 'Hides behind a tiled panel', 'Ordinary single-phase supply'], { supplierSnapshot: LH, models: 'HeatForm Velocity: 4 kW inverter power pack; hidden (tileable panel) or bracket mount; Anthracite or Light Grey, other RAL colours extra' }),
        choice('Robotic pool cleaner', 'A robot that cleans the floor and walls on its own.', ['Less time cleaning', 'Cleaner water']),
        choice('Dolphin Liberty 400 cordless robotic cleaner', 'A cordless Dolphin robot with no cable to tangle, run from the My Dolphin app.', ['No cable', 'App control', 'Floor and walls'], { catalogueSku: 'DSS400LIB', supplierSnapshot: 'Certikin', models: 'DSS400LIB Liberty 400 · DSS600LIB Liberty 600 · DSM550 M550 corded with app' }),
        choice('Wybot S2 cordless robotic cleaner', 'A battery robot for pools up to 90 m² that cleans the floor, walls and waterline for up to three and a half hours, with a depth sensor and fine double filter. Three-year guarantee.', ['No cable', 'Floor, walls and waterline', 'Three-year guarantee'], { supplierSnapshot: LH, models: 'Wybot C1 (50 m²) · S1 (75 m²) · S2 (90 m²) · M2 Vision (200 m², camera)' }),
        choice('Pool alarm', 'An alarm that sounds if someone or something enters the water.', ['Peace of mind with children']),
        choice('Massage jets', 'Air or water jets built into a seat or step.', ['Relax and unwind'])
      ]),
      group('Included in your build', 'Everything below is part of the build. There is nothing extra to pay for these.', 'locked', [
        choice('Design, drawings and engineering', 'Detailed drawings of your pool, plant room and services.', [], { selected: true }),
        choice('Excavation and spoil removal', 'Digging out the pool and taking the spoil away, up to the allowance shown in the terms.', [], { selected: true }),
        choice('Plant room equipment and pipework', 'Pump, filtration, valves and all the pipework between the pool and the plant room.', [], { selected: true }),
        choice('Commissioning and handover', 'We fill, balance and start up the pool, then show you how everything works.', [], { selected: true })
      ])
    ]);
    var pages = [
      page('welcome', 'Cover', {}),
      page('letter', 'Intro letter', { label: 'A note from us', heading: 'Thank you for inviting us to design your pool', body: 'It was a pleasure to meet you and talk through the plans for your garden.\n\nThis proposal sets out the pool we would build for you, the choices still open to you and exactly what it costs. Take your time, choose the options that suit you, and get in touch with any questions. We are always happy to talk it through.', name: '', role: '' }),
      page('about', 'About us', { heading: 'Designed carefully. Built properly.' }),
      page('gallery', 'Gallery', { label: 'Our work', heading: 'Pools we have built', intro: 'A few recent builds. We are happy to put you in touch with past customers.', images: [] }),
      page('options', 'Pool specification', {}),
      page('layout', 'Pool layout', { heading: 'Your pool layout', intro: 'The drawing and sizes for this version of your proposal. We confirm every level on site before we dig.' }),
      page('timeline', 'Build stages', { label: 'Your build', heading: 'From your go-ahead to your first swim', intro: 'A typical build takes 8 to 12 weeks on site, depending on the construction, ground and weather. We agree a start date with you when you accept.', steps: [
        { title: 'Accept and deposit', text: 'Sign online and pay the deposit to book your build slot.' },
        { title: 'Survey and final design', text: 'We survey levels, access and services, and agree the final drawings with you.' },
        { title: 'Excavation', text: 'We mark out, dig the pool and plant room, and take the spoil away.' },
        { title: 'Structure and pipework', text: 'The base, walls and all the pipework go in and are pressure tested.' },
        { title: 'Finish and coping', text: 'Interior finish, coping and paving are fitted.' },
        { title: 'Fill and commission', text: 'We fill the pool, start up the plant and balance the water.' },
        { title: 'Handover', text: 'We show you how everything works and hand over your manuals and guarantees.' }
      ] }),
      page('text', 'Included and not included', { label: 'Clear scope', heading: 'What your price includes, and what it does not', body: 'Included: everything shown in this proposal as part of your pool, the choices you select, design, excavation and spoil removal up to the stated allowance, plant room equipment and pipework, commissioning and handover.\n\nNot included unless listed: planning or building regulations fees, removal of rock, water or contaminated ground found when digging, a new electrical or gas supply to the plant room, extra access works, landscaping beyond the pool surround, and the water to fill the pool.', image: '', side: 'right' }),
      page('reviews', 'Reviews', { label: 'Customers', heading: 'What our customers say', items: [{ text: '', name: '' }] }),
      page('faqs', 'Questions and answers', { label: 'Questions', heading: 'Questions customers often ask', items: [
        { q: 'How long does a build take?', a: 'Most builds take 8 to 12 weeks on site. We give you a programme before we start and keep you updated every week.' },
        { q: 'Do I need planning permission?', a: 'Most garden pools do not, but it depends on your home and location. We check during the survey and help with any application.' },
        { q: 'What will it cost to run?', a: 'It depends on size, heating, cover and how often you swim. A good cover and an inverter heat pump keep costs well down; we can give you an estimate for your pool.' },
        { q: 'What guarantees do I get?', a: 'Your structure, finish and equipment each carry a guarantee. The details are set out in the terms and in your handover pack.' },
        { q: 'Can I change my choices later?', a: 'Yes. You can change your choices here before you sign, and we will confirm any change after that in writing.' }
      ] }),
      page('documents', 'Documents', { heading: 'Everything useful, kept with your proposal.', intro: 'Specification sheets and brochures for the equipment in this proposal.' }),
      page('terms', 'Terms', { label: 'Terms', heading: 'Our terms in plain words', body: 'Add your terms here: deposit and stage payments, what happens if ground conditions differ, access and working hours, guarantees, and how changes are agreed.' }),
      page('investment', 'Investment and payment plan', { heading: 'Your investment, clearly set out', intro: 'Your current choices are reflected below. Prices include VAT and relate to this version of your proposal.' }),
      page('acceptance', 'Accept and sign', {})
    ];
    pages.forEach(function(p, i){ p.order = (i + 1) * 10; });
    return {
      id: 'QTPL-STARTER-POOL-BUILD', builtIn: true, name: 'New pool build', projectType: 'New Pool Build',
      description: 'A complete brochure for an in-ground pool: every specification choice, build stages, what is included, questions and signing. To keep your prices: use it, add them, then choose Quote steps, Save as a template.',
      createdAt: '2026-12-11T00:00:00.000Z', pages: pages, sections: sections,
      presentation: { heroTitle: 'Your new swimming pool, designed around your home.', heroIntro: 'A private proposal from Pool Bros: the pool, your choices and exactly what it costs, in one place.', heroImage: '', heroImagePosition: 'center',
        about: 'Pool Bros designs and builds swimming pools with one team responsible from the first drawing to the day you swim, and long after.', theme: { style: 'waterline', gradient: 'pool' } },
      poolLayout: { shape: 'rectangle', length: 10, width: 4, shallowDepth: 1.1, deepDepth: 1.8, shallowLength: 3, slopeLength: 3, customPoints: [], components: [], notes: '' },
      mediaLibrary: []
    };
  }

  // v1.169 Liner starters, design first. The customer picks one finish for the whole pool from real swatches and sees it
  // on a 3D pool (and, where we have one, a photo of a real pool in that finish); then an optional waterline border,
  // different walls and, for site lining, the steps. section.liner tells the proposal which part each group is.
  // Customers see plain descriptive names only. The maker and its design name are kept for staff in the option's
  // supplier fields (never shown to the customer), so the same product can be ordered from any supplier.
  // Swatch and pool photos come from the makers' brochures in the owner's library, cropped clear of logos and text.
  var LIB = '/assets/quote-library/bag-liner/';
  var SITE = '/assets/quote-library/site-liner/';
  var PHOTO = '/assets/quote-library/liner-photos/';
  var WIDE1 = { columns: 1, style: { columns: 1, width: 'standard', radius: 14, spacing: 18, align: 'left' } };
  var LOOK_BADGE = { plain: 'Plain colour', mosaic: 'Mosaic and tiles', stone: 'Stone and marble', textured: 'Textured anti-slip', designer: 'Designer 3D', feature: 'Feature wall' };
  // d: { file, name, look, maker, code, photo, tier, slip, kind }
  function finish(dir, d, extra){
    return choice(d.name, '', [], Object.assign({ image: dir + d.file + '.jpg', liner: d.kind || (d.look === 'plain' ? 'plain' : 'pattern'), look: d.look, tier: d.tier || '', slip: !!d.slip,
      photo: d.photo ? PHOTO + d.photo + '.jpg' : '', badge: LOOK_BADGE[d.look] || '', supplierSnapshot: d.maker, supplierSkuSnapshot: d.code }, extra || {}));
  }
  function swatchGroup(title, intro, part, options, extra){
    return group(title, intro, 'single', options, Object.assign({ eyebrow: 'Design your liner', layout: 'swatches', liner: part, priceMode: 'included', questions: false, columns: 4, style: { columns: 4, width: 'wide', radius: 12, spacing: 12, align: 'left' } }, extra || {}));
  }
  function sameAs(what){ return choice('Same as your finish', 'The ' + what + ' match the finish you have chosen.', [], { liner: 'match', selected: true, badge: 'Matches your finish' }); }

  // Bag liner designs: [file, plain name, look, maker's design name, photo of a real pool in a finish like it]
  var BAG = 'Bag liner 0.75 mm – ';
  var BAG_PLAINS = [['plain-white', 'White', 'White', 'pool-plain-white'], ['plain-adriatic-blue', 'Adriatic blue', 'Adriatic Blue', 'pool-plain-adriatic-blue'], ['plain-ice-blue', 'Ice blue', 'Ice Blue', 'pool-plain-light-blue'], ['plain-sand', 'Sand', 'Sand', 'pool-plain-sand'], ['plain-aqua', 'Aqua', 'Aqua', 'pool-plain-caribbean-green'], ['plain-pale-grey', 'Pale grey', 'Pale Grey', 'pool-plain-light-grey'], ['plain-dark-grey', 'Dark grey', 'Dark Grey', 'pool-plain-dark-grey']]
    .map(function(x){ return { file: x[0], name: x[1], look: 'plain', maker: 'Certikin', code: BAG + x[2], photo: x[3] }; });
  var BAG_PATTERNS = [['pt-black-slate', 'Black slate', 'stone', 'Black Slate'], ['pt-granit-grey', 'Grey granite', 'stone', 'Granit Grey'], ['pt-granit-green', 'Green granite', 'stone', 'Granit Green'], ['pt-mosaic', 'Blue mosaic', 'mosaic', 'Mosaic'], ['pt-crystal-mosaic', 'Light blue mosaic', 'mosaic', 'Crystal Mosaic'], ['pt-gemstone-light-blue', 'Light blue pebble', 'stone', 'Gemstone Light Blue'], ['pt-persia-blue-mosaic', 'Classic blue mosaic', 'mosaic', 'Persia Blue Mosaic'], ['pt-persia-sand-mosaic', 'Sand mosaic', 'mosaic', 'Persia Sand Mosaic'], ['pt-persia-grey-mosaic', 'Grey mosaic', 'mosaic', 'Persia Grey Mosaic'], ['pt-ocean-midnight', 'Midnight pebble', 'stone', 'Ocean Midnight'], ['pt-antigua', 'Grey pebble', 'stone', 'Antigua'], ['pt-sandstone', 'Sandstone pebble', 'stone', 'Sandstone'], ['pt-riverstone', 'Blue river pebble', 'stone', 'Riverstone'], ['pt-blue-marble', 'Blue marble', 'stone', 'Blue Marble']]
    .map(function(x){ return { file: x[0], name: x[1], look: x[2], maker: 'Certikin', code: BAG + x[3] }; });
  var BAG_FEATURE = [['ct-silver-horizon', 'Black and silver tile wall', 'Silver Horizon'], ['ct-rayleigh', 'Blue lattice border wall', 'Rayleigh'], ['ct-sierra-midnight', 'Grey medallion border wall', 'Sierra Midnight'], ['ct-blue-slate-aquashimmer', 'Blue slate shimmer wall', 'Blue Slate Aquashimmer']]
    .map(function(x){ return { file: x[0], name: x[1], look: 'feature', kind: 'contemporary', maker: 'Certikin', code: BAG + x[2] + ' (contemporary wall)' }; });
  var BAG_BORDERS = [['tb-mosaic', 'Blue mosaic border', 'Mosaic'], ['tb-crystal-mosaic', 'Light blue mosaic border', 'Crystal Mosaic'], ['tb-persia-blue-mosaic', 'Classic blue mosaic border', 'Persia Blue Mosaic'], ['tb-persia-grey', 'Grey mosaic border', 'Persia Grey'], ['tb-persia-sand-mosaic', 'Sand mosaic border', 'Persia Sand Mosaic'], ['tb-oxford-grey', 'Grey scroll border', 'Oxford Grey'], ['tb-oxford-sand', 'Sand scroll border', 'Oxford Sand']];

  // The bag liner package, shared by the bag liner starter and the bag-or-site starter. extra is merged into every
  // group ({ when: 'type-bag' } shows them only when the customer chooses a bag liner).
  function bagGroups(extra){
    var designs = BAG_PLAINS.concat(BAG_PATTERNS);
    return [
      group('Preparing your pool', 'Before the new liner goes in we make sure the pool is sound, so it lasts as long as it should.', 'locked', [
        choice('Leak test, liner removal and shell inspection', 'We pressure test all accessible pipework and find any leak, drain the pool safely, take out and dispose of the old liner with its fittings and fixings, then inspect the exposed shell for movement, damage or anything that may have caused the old liner to fail. Any repairs are agreed with you before we go on.', ['Leak detection and pressure testing', 'Old liner removed and taken away', 'Pool shell inspected'], { selected: true, image: PHOTO + 'renovation-before-after.jpg' })
      ], Object.assign({ eyebrow: 'Included as standard', priceMode: 'full' }, WIDE1)),
      swatchGroup('Your liner design', 'Choose one design for your pool. It is shown on the pool beside the swatches, and where we have one, on a real pool lined in that look. Plain colours are calm and timeless; mosaics and stone give the look of a tiled pool.', 'floor',
        designs.map(function(d){ return finish(LIB, d, d.file === 'plain-adriatic-blue' ? { selected: true } : {}); })),
      swatchGroup('Waterline border', 'A band of printed tiles round the pool at the waterline. It frames the water and hides the waterline mark. Leave it out for a clean, modern look.', 'band',
        [choice('No border', 'The walls run up to the coping in one finish.', [], { liner: 'none', badge: 'None' })]
          .concat(BAG_BORDERS.map(function(x, i){ return choice(x[1], '', [], { image: LIB + x[0] + '.jpg', liner: 'band', badge: i === 1 ? 'Most chosen' : 'Mosaic border', selected: i === 1, supplierSnapshot: 'Certikin', supplierSkuSnapshot: BAG + x[2] + ' tile band' }); }))),
      swatchGroup('Walls', 'Most pools have the same design on the floor and walls. You can also choose different walls, such as a plain colour above a stone floor, or a feature wall with its own printed border.', 'wall',
        [sameAs('walls')].concat(designs.map(function(d){ return finish(LIB, d); }), BAG_FEATURE.map(function(d){ return finish(LIB, d); }))),
      group('Supply and installation', 'Your liner is made to measure for your pool from 0.75 mm vinyl and fitted by the Pool Bros team, with everything it needs to sit right and stay right.', 'locked', [
        choice('Made to measure, supplied and fitted', 'We measure your pool precisely and order the liner in your chosen design. Then we lay a new deluxe underlay, fit a liner lock profile where needed with tape and adhesive, vacuum the liner into place, fit the faceplates and seals, and fill the pool.', ['0.75 mm vinyl, made to measure', 'Deluxe underlay for a smoother finish', 'Faceplates and seals refitted', 'Pool filled and checked'], { selected: true, image: LIB + 'photo-slate-liner-pool.jpg' })
      ], Object.assign({ eyebrow: 'Included as standard', priceMode: 'full' }, WIDE1))
    ].map(function(g){ return Object.assign(g, extra || {}); });
  }

  // Site lining finishes. Each range: [price level, look, anti-slip, maker, maker's range name, photo prefix,
  // designs as [file, plain name, maker's design name, look (if not the range's), anti-slip (if not the range's), photo]]
  var SITE_RANGES = [
    ['tier-standard', 'plain', false, 'Renolit Alkorplan', 'Alkorplan 2000', [['plain2000-white', 'White', 'White', 0, 0, 'pool-plain-white'], ['plain2000-sand', 'Sand', 'Sand', 0, 0, 'pool-plain-sand'], ['plain2000-light-blue', 'Light blue', 'Light Blue', 0, 0, 'pool-plain-light-blue'], ['plain2000-adriatic-blue', 'Adriatic blue', 'Adriatic Blue', 0, 0, 'pool-plain-adriatic-blue'], ['plain2000-caribbean-green', 'Caribbean green', 'Caribbean Green', 0, 0, 'pool-plain-caribbean-green'], ['plain2000-light-grey', 'Light grey', 'Light Grey', 0, 0, 'pool-plain-light-grey'], ['plain2000-dark-grey', 'Dark grey', 'Dark Grey', 0, 0, 'pool-plain-dark-grey'], ['plain2000-black', 'Black', 'Black', 0, 0, 'pool-plain-black']]],
    ['tier-standard', 'mosaic', false, 'Renolit Alkorplan', 'Alkorplan 3000', [['pattern-persia-blue', 'Classic blue mosaic', 'Persia Blue'], ['pattern-persia-sand', 'Sand mosaic', 'Persia Sand'], ['pattern-bysance-blue', 'Pale blue mosaic', 'Bysance Blue'], ['pattern-blue-marble', 'Blue marble', 'Blue Marble', 'stone'], ['pattern-carrara', 'Blue crazy paving', 'Carrara', 'stone'], ['pattern-platinum', 'Sea-green pebble', 'Platinum', 'stone']]],
    ['tier-standard', 'mosaic', false, 'CGT', 'Aquadecor', [['aquadecor-cyrus-blue', 'Blue glass mosaic', 'Cyrus Blue'], ['aquadecor-cyrus-santorini', 'Grey-green glass mosaic', 'Cyrus Santorini'], ['aquadecor-cyrus-sand', 'Sand glass mosaic', 'Cyrus Sand'], ['aquadecor-skyline-pearl', 'Teal and grey glass mosaic', 'Skyline Pearl'], ['aquadecor-plaza', 'Midnight glass mosaic', 'Plaza'], ['aquadecor-jellistone-blue-pearl', 'Deep blue pearl tiles', 'Jellistone Blue Pearl'], ['aquadecor-jellistone-green-pearl', 'Turquoise pearl tiles', 'Jellistone Green Pearl'], ['aquadecor-oceanstone', 'Blue speckled stone', 'Oceanstone', 'stone'], ['aquadecor-sparkle', 'Blue and white marble', 'Sparkle', 'stone'], ['aquadecor-butterfly-pearl', 'Gold and blue shell mosaic', 'Butterfly Pearl']]],
    ['tier-premium', 'textured', true, 'Renolit Alkorplan', 'Alkorplan Relief', [['relief-white', 'Textured white', 'White', 0, 0, 'pool-textured-white'], ['relief-sand', 'Textured sand', 'Sand', 0, 0, 'pool-textured-sand'], ['relief-light-blue', 'Textured light blue', 'Light Blue', 0, 0, 'pool-textured-light-blue'], ['relief-adriatic-blue', 'Textured Adriatic blue', 'Adriatic Blue', 0, 0, 'pool-textured-adriatic-blue'], ['relief-caribbean-green', 'Textured Caribbean green', 'Caribbean Green', 0, 0, 'pool-textured-caribbean-green'], ['relief-light-grey', 'Textured light grey', 'Light Grey', 0, 0, 'pool-textured-light-grey'], ['relief-dark-grey', 'Textured dark grey', 'Dark Grey', 0, 0, 'pool-textured-dark-grey'], ['relief-black', 'Textured black', 'Black', 0, 0, 'pool-textured-black']]],
    ['tier-premium', 'mosaic', true, 'Renolit Alkorplan', 'Alkorplan Tiled', [['tiled-quartz', 'Large pale-aqua tiles', 'Quartz'], ['tiled-jade', 'Large jade tiles', 'Jade']]],
    ['tier-premium', 'stone', true, 'CGT', 'Aquasense', [['aquasense-black-slate', 'Black slate', 'Black Slate'], ['aquasense-granit-green', 'Green granite', 'Granit Green'], ['aquasense-granit-grey', 'Grey granite', 'Granit Grey'], ['aquasense-granit-blue', 'Blue granite', 'Granit Blue'], ['aquasense-granit-sand', 'Sand granite', 'Granit Sand'], ['aquasense-golden-riviera', 'Golden sandstone', 'Golden Riviera'], ['aquasense-white-riviera', 'White speckled stone', 'White Riviera'], ['aquasense-calacatta-marble', 'White marble', 'Calacatta Marble']]],
    ['tier-premium', 'stone', true, 'CGT', 'Signature', [['signature-fidji-green', 'Dark green slate tiles', 'Fidji Green'], ['signature-fidji-vintage-grey', 'Grey slate tiles', 'Fidji Vintage Grey'], ['signature-fidji-brown-sand', 'Brown and sand slate tiles', 'Fidji Brown Sand'], ['signature-fidji-french-coast', 'Blue slate tiles', 'Fidji French Coast'], ['signature-golden-basalt', 'Golden basalt tiles', 'Golden Basalt'], ['signature-brown-basalt', 'Dark basalt tiles', 'Brown Basalt'], ['signature-granit-gold', 'Gold granite', 'Granit Gold'], ['signature-3d-mosaic', 'Embossed blue mosaic', '3D Mosaic', 'mosaic']]],
    ['tier-premium', 'designer', true, 'Renolit Alkorplan', 'Alkorplan Alive', [['alive-chandra', 'Grey stone wash', 'Chandra', 0, 0, 'pool-chandra'], ['alive-dhyana', 'Blue stone wash', 'Dhyana', 0, 0, 'pool-dhyana'], ['alive-prana', 'Green stone wash', 'Prana', 0, 0, 'pool-prana']]],
    ['tier-luxury', 'designer', false, 'Renolit Alkorplan', 'Alkorplan Touch', [['touch-elegance', 'Dark slate', 'Elegance', 0, 0, 'pool-elegance'], ['touch-relax', 'Sand stone', 'Relax', 0, 0, 'pool-relax'], ['touch-vanity', 'White veined marble', 'Vanity', 0, 1, 'pool-vanity'], ['touch-authentic', 'Rust-red rock', 'Authentic', 0, 1, 'pool-authentic'], ['touch-sublime', 'Travertine', 'Sublime', 0, 0, 'pool-sublime'], ['touch-prestige', 'Silver grey stone', 'Prestige', 0, 0, 'pool-prestige'], ['touch-origin', 'Speckled white granite', 'Origin', 0, 0, 'pool-origin']]],
    ['tier-luxury', 'designer', false, 'Renolit Alkorplan', 'Alkorplan Vogue', [['vogue-tropical', 'Sage green concrete', 'Tropical', 0, 0, 'pool-tropical'], ['vogue-summer', 'Turquoise wash', 'Summer', 0, 0, 'pool-summer'], ['vogue-urban', 'Grey concrete', 'Urban', 0, 0, 'pool-urban'], ['vogue-vintage', 'Patterned sand tile', 'Vintage', 0, 0, 'pool-vintage']]],
    ['tier-luxury', 'mosaic', false, 'Renolit Alkorplan', 'Alkorplan Ceramics', [['ceramics-etna', 'Grey ceramic tiles', 'Etna'], ['ceramics-atenea', 'Blue ceramic tiles', 'Atenea']]]
  ];
  var SITE_FINISHES = [];
  SITE_RANGES.forEach(function(r){ r[5].forEach(function(d){
    SITE_FINISHES.push({ file: d[0], name: d[1], look: d[3] || r[1], slip: d[4] ? true : r[2], tier: r[0], maker: r[3], code: r[4] + ' – ' + d[2], photo: d[5] || '' });
  }); });
  var SITE_BORDERS = [['pattern-persia-blue', 'Classic blue mosaic border', 'Alkorplan 3000 – Persia Blue'], ['pattern-persia-sand', 'Sand mosaic border', 'Alkorplan 3000 – Persia Sand'], ['pattern-bysance-blue', 'Pale blue mosaic border', 'Alkorplan 3000 – Bysance Blue'], ['aquadecor-cyrus-blue', 'Blue glass mosaic border', 'CGT Aquadecor – Cyrus Blue'], ['aquadecor-cyrus-santorini', 'Grey-green glass mosaic border', 'CGT Aquadecor – Cyrus Santorini'], ['aquadecor-cyrus-sand', 'Sand glass mosaic border', 'CGT Aquadecor – Cyrus Sand'], ['aquadecor-skyline-pearl', 'Teal and grey mosaic border', 'CGT Aquadecor – Skyline Pearl'], ['aquadecor-plaza', 'Midnight mosaic border', 'CGT Aquadecor – Plaza'], ['signature-3d-mosaic', 'Embossed blue mosaic border', 'CGT Signature – 3D Mosaic']];
  var SITE_SUPPLY = [
    ['tier-standard', 'Standard finishes', 'Plain colours, mosaics and glass-mosaic prints in a 1.5 mm reinforced membrane.', ['1.5 mm reinforced membrane']],
    ['tier-premium', 'Premium finishes', 'Textured, stone and slate-tile finishes in a thicker reinforced membrane, anti-slip all over (DIN 51097 Category C).', ['Thicker reinforced membrane', 'Anti-slip all over']],
    ['tier-luxury', 'Luxury finishes', 'Designer finishes printed, embossed and lacquered to look and feel like natural stone, concrete or ceramic, in a membrane up to 2 mm thick.', ['Up to 2 mm, the thickest membrane', 'Embossed designer finish']]
  ];
  function siteGroups(extra){
    var whenOf = function(t){ return extra && extra.when ? extra.when + ' ' + t : t; };
    return [
      group('Preparing your pool', 'A welded membrane is only as good as the surface beneath it, so we take the time to get the shell right.', 'locked', [
        choice('Drain, strip and prepare the shell', 'We drain the pool safely and remove the old liner or finish, taking it all away. Then we prepare the shell for the membrane: high spots ground back, cracks and hollows filled, and the surface left smooth, clean and dry. We pressure test the accessible pipework and agree any repairs with you before we go on.', ['Old liner or finish removed and taken away', 'Shell repaired and smoothed', 'Pipework pressure tested'], { selected: true, image: PHOTO + 'renovation-before-after.jpg' })
      ], Object.assign({ eyebrow: 'Included as standard', priceMode: 'full' }, WIDE1)),
      swatchGroup('Your finish', 'Choose one finish for your pool. Each shows its price level (Standard, Premium or Luxury), and the price for that level is shown below. Pick a look to narrow the list, and see the finish on the pool beside it or on a real pool lined in it.', 'floor',
        SITE_FINISHES.map(function(d){ return finish(SITE, d, d.file === 'aquasense-black-slate' ? { selected: true, recommended: true } : {}); })),
      swatchGroup('Waterline border', 'A band of mosaic membrane welded in round the pool at the waterline. It frames the water and hides the waterline mark.', 'band',
        [choice('No border', 'The walls run up to the coping in one finish.', [], { liner: 'none', badge: 'None', selected: true })]
          .concat(SITE_BORDERS.map(function(d){ return choice(d[1], '', [], { image: SITE + d[0] + '.jpg', liner: 'band', badge: 'Mosaic border', supplierSnapshot: d[2].indexOf('CGT') === 0 ? 'CGT' : 'Renolit Alkorplan', supplierSkuSnapshot: d[2] + ' (border)' }); }))),
      swatchGroup('Walls', 'Most pools have the same finish on the floor and walls. Contrasting walls work well too, such as a plain colour above a stone floor.', 'wall',
        [sameAs('walls')].concat(SITE_FINISHES.map(function(d){ return finish(SITE, d); }))),
      swatchGroup('Steps, seats and ledges', 'Steps and ledges can be finished in a textured anti-slip membrane. A contrasting colour makes each step edge easy to see.', 'steps',
        [sameAs('steps, seats and ledges')].concat(SITE_FINISHES.filter(function(d){ return d.look === 'textured'; }).map(function(d){ return finish(SITE, d, { liner: 'anti-slip', badge: 'Anti-slip' }); })))
    ].concat(SITE_SUPPLY.map(function(t){
      return group('Supply and installation: ' + t[1], t[2] + ' Supplied, welded in your pool and finished by our installers.', 'locked', [
        choice('Supplied, welded and finished by our installers', 'A protective geotextile underlay and perimeter fixing profile go in first. Then the membrane is laid, cut to fit and hot-air welded in place, round every step and corner, and each seam is sealed with liquid PVC. New liner fittings, faceplates and gaskets are fitted and the pool is filled and checked.', t[3].concat(['Hot-air welded, every seam sealed', 'Liner fittings, faceplates and gaskets', 'Pool filled and checked']), { selected: true, image: PHOTO + 'steps-grey-curved.jpg' })
      ], Object.assign({ eyebrow: 'Included in your price', priceMode: 'full', when: whenOf(t[0]) }, WIDE1));
    })).map(function(g){ var w = g.when; Object.assign(g, extra || {}); if (w) g.when = w; return g; });
  }
  function linerExtras(){
    return group('Finishing touches', 'Optional extras that make the most of your new finish. Add any that suit you.', 'multi', [
      choice('Solar cover', 'A made-to-measure solar cover to keep heat in, cut evaporation and keep the new finish clean between swims.', ['Keeps heat in', 'Protects the new finish']),
      choice('Water balancing and start-up', 'We balance the water after the fill and leave the pool ready to swim, with the right levels from day one.', ['Balanced water from day one', 'Protects the new finish']),
      choice('New LED pool light', 'The best time to upgrade the lighting is while the pool is empty: we fit a new LED light and its liner fitting at the same time.', ['Fitted while the pool is empty', 'Low running cost'])
    ], { eyebrow: 'Add to your pool' });
  }
  function linerPages(o){
    var pages = [
      page('welcome', 'Cover', {}),
      page('letter', 'Intro letter', { label: 'A note from us', heading: 'Thank you for asking us to reline your pool', body: o.letter, name: '', role: '' }),
      page('gallery', 'Inspiration', { label: 'Inspiration', heading: o.galleryHeading, intro: o.galleryIntro, images: o.gallery }),
      page('text', o.aboutTitle, o.about),
      page('options', 'Your liner', {}),
      page('timeline', 'How we reline your pool', { label: 'The work', heading: o.timelineHeading, intro: o.timelineIntro, steps: o.steps }),
      page('text', 'Good to know', o.goodToKnow),
      page('faqs', 'Questions and answers', { label: 'Questions', heading: 'Questions customers often ask', items: o.faqs }),
      page('documents', 'Documents', { heading: 'Everything useful, kept with your proposal.', intro: 'Liner samples, the brochure and anything else useful for your pool.' }),
      page('terms', 'Terms', { label: 'Terms', heading: 'Our terms in plain words', body: 'Add your terms here: deposit, when the balance is due, what happens if the shell needs repairs, access and working hours, and how changes are agreed.' }),
      page('investment', 'Investment', { heading: 'Your investment, clearly set out', intro: 'Your current choices are reflected below. Prices include VAT and relate to this version of your proposal.' }),
      page('acceptance', 'Accept and sign', {})
    ];
    pages.forEach(function(p, i){ p.order = (i + 1) * 10; });
    return pages;
  }
  function linerStarter(id, name, description, pages, sections, hero){
    return { id: id, builtIn: true, name: name, projectType: 'Liner Replacement', description: description, createdAt: '2026-12-17T00:00:00.000Z', pages: pages, sections: sections,
      presentation: { heroTitle: hero[0], heroIntro: hero[1], heroImage: hero[2], heroImagePosition: 'center', about: 'Pool Bros relines pools with one team responsible from the first measure to the day you swim again.', theme: { style: 'waterline', gradient: 'pool' } },
      poolLayout: { shape: 'rectangle', length: 10, width: 4, shallowDepth: 1.1, deepDepth: 1.8, shallowLength: 3, slopeLength: 3, customPoints: [], components: [], notes: '' },
      mediaLibrary: [] };
  }
  var BAG_STEPS = [
    { title: 'Accept and measure', text: 'Sign online, then we measure your pool precisely and order your liner.' },
    { title: 'Test and drain', text: 'We pressure test the pipework, then drain the pool safely.' },
    { title: 'Remove and inspect', text: 'The old liner comes out and we inspect the shell, agreeing any repairs with you.' },
    { title: 'Underlay and liner', text: 'New deluxe underlay goes down, then the liner is fitted and vacuumed into place.' },
    { title: 'Fittings and fill', text: 'Faceplates and seals go back on and the pool is filled.' },
    { title: 'Ready to swim', text: 'We check everything, balance the water and hand the pool back to you.' }
  ];
  var SITE_ABOUT = { label: 'Welded in place', heading: 'What site lining is, and why it lasts', body: 'Site lining uses reinforced PVC membrane 1.5 to 2 mm thick, two to three times the thickness of a standard 0.75 mm bag liner. It is laid in your pool in widths, cut to fit and hot-air welded together on site, and every seam is sealed with liquid PVC.\n\n• A tailored, crease-free finish that follows every step, seat and corner\n• Suits almost any pool: concrete, render, steel, aluminium, timber or fibreglass\n• Lacquered surface for strong resistance to staining, fading and wear; UV stabilised and anti-microbial\n• Anti-slip finishes certified to DIN 51097 Category C for steps, seats and ledges\n• Certified membranes from leading European makers, made for home and commercial pools', image: SITE + 'photo-site-weld-closeup.jpg', side: 'right' };
  var SITE_FAQS = [
    { q: 'How is site lining different from a bag liner?', a: 'A bag liner is 0.75 mm vinyl made in a factory to your measurements and fitted in one piece. Site lining is 1.5 to 2 mm reinforced membrane laid and welded in your pool, so it fits every step and corner exactly, without creases, and is far tougher.' },
    { q: 'How long will it last?', a: 'Reinforced membrane is built for the long term. With balanced water and good care it typically lasts well beyond a standard liner, often 15 years or more.' },
    { q: 'Can it go over my steps and seats?', a: 'Yes. The membrane is welded round steps, seats and ledges, and these can be finished in a certified anti-slip membrane.' },
    { q: 'How long will the pool be out of use?', a: 'Usually three to five days on site, depending on the size and shape of the pool, plus the time to fill.' },
    { q: 'Can I see the finishes in real life?', a: 'Yes. We are happy to bring samples so you can see and feel the real membrane.' },
    { q: 'What if the shell needs repairs?', a: 'We inspect it once the old finish is out. If anything needs doing we explain it, price it and agree it with you before we go on.' }
  ];

  // "Bag liner replacement"
  function bagLiner(){
    n = 0; ns = 'BAGLINER';
    var sections = bagGroups().concat([linerExtras()]);
    var pages = linerPages({
      letter: 'A new liner is the quickest way to make a pool feel brand new.\n\nThis proposal sets out how we will prepare your pool, the liner we would fit and exactly what it costs. Choose your design below and you will see it on a pool straight away, and on a real pool lined in that look. If you would like to see the real thing, we are happy to bring free samples.',
      galleryHeading: 'A new liner changes everything', galleryIntro: 'Plain and calm, or patterned and bold: the liner sets the whole look of your pool.',
      gallery: [PHOTO + 'pool-blue-infinity.jpg', LIB + 'photo-slate-liner-pool.jpg', PHOTO + 'pool-plain-adriatic-blue.jpg', PHOTO + 'pool-plain-sand.jpg', PHOTO + 'pool-plain-light-grey.jpg', PHOTO + 'pool-plain-white.jpg'],
      aboutTitle: 'Your made-to-measure liner', about: { label: 'Made to measure', heading: 'A liner made for your pool', body: 'Your liner is made to measure from premium 0.75 mm (30 thou) vinyl and comes with a 10 year pro-rata guarantee on the seams and joins.\n\n• Lacquered surface protects against UV, staining and wear\n• Anti-microbial protection against biological growth and marking\n• Flexible, tough and resistant to tears and punctures\n• Smooth-seam welding for flatter, neater seams\n• Delivered rolled, not folded, so it goes in without creases from the box', image: LIB + 'photo-slate-liner-pool.jpg', side: 'right' },
      timelineHeading: 'From measuring to swimming', timelineIntro: 'Most liner replacements take two to three days on site once the liner arrives. Liners are made to order and usually arrive within a few weeks of measuring.', steps: BAG_STEPS,
      goodToKnow: { label: 'Good to know', heading: 'Getting the best from your new liner', body: 'Bag liners are made in the factory to your pool\'s measurements. They are very accurate, but they cannot match the precision of lining on site: a few millimetres\' difference across a pool can leave small creases. If you want a completely crease-free finish, ask us about site lining.\n\nPatterns may not line up exactly at the seams, and darker vinyls can show a fine lighter line along a weld. Both are normal and are not faults.\n\nColours look deeper once the pool is full. The pool shown in this proposal is a guide; ask us for free samples to see the real vinyl.\n\nWe fit liners when it is 10°C or warmer, so the vinyl stretches correctly.', image: PHOTO + 'pool-plain-adriatic-blue.jpg', side: 'left' },
      faqs: [
        { q: 'How long will my new liner last?', a: 'With balanced water and a cover between swims, a 0.75 mm liner typically lasts 10 to 15 years or more. It carries a 10 year pro-rata guarantee on the seams and joins.' },
        { q: 'How long will the pool be out of use?', a: 'Usually two to three days on site, plus the time to fill. We agree the dates with you once your liner is ordered.' },
        { q: 'Can I see the designs in real life?', a: 'Yes. Samples are free and we are happy to bring them to you.' },
        { q: 'What if the shell needs repairs?', a: 'We inspect it once the old liner is out. If anything needs doing we explain it, price it and agree it with you before we go on.' },
        { q: 'Do you need to measure the pool?', a: 'Yes, we measure precisely before ordering, so the liner is made for your pool.' }
      ]
    });
    return linerStarter('QTPL-STARTER-BAG-LINER', 'Bag liner replacement', 'A visual brochure for a new made-to-measure liner: the customer chooses one design, an optional waterline border and different walls if they like, sees them on a 3D pool and on real lined pools, then preparation, supply and fitting, extras and signing. Add your prices, then choose Quote steps, Save as a template to keep them.', pages, sections,
      ['A new liner, made to measure for your pool.', 'Your private proposal from Pool Bros: choose your design, see it on your pool, and know exactly what it costs.', PHOTO + 'pool-blue-infinity.jpg']);
  }

  // "Site lining": reinforced membrane laid and heat-welded in the pool, fitting included. The price is set per price
  // level; only the level of the chosen finish is shown, priced and accepted (when: 'tier-…').
  function siteLiner(){
    n = 0; ns = 'SITELINER';
    var sections = siteGroups().concat([linerExtras()]);
    var pages = linerPages({
      letter: 'Site lining is the premium way to finish a pool. Instead of a liner made in a factory, a thick reinforced membrane is laid in your pool and heat-welded in place by our installers, so it follows every wall, step and corner exactly, with no creases.\n\nThis proposal sets out how we will prepare your pool, the finish we would fit and exactly what it costs, with fitting included. Choose your finish below and you will see it on a pool straight away, and on a real pool lined in it. We are happy to bring samples so you can see and feel the real membrane.',
      galleryHeading: 'Finished by hand, in your pool', galleryIntro: 'Every site-lined pool is welded in place, round every step and corner.',
      gallery: [PHOTO + 'steps-green-stone.jpg', PHOTO + 'pool-white-arch.jpg', PHOTO + 'steps-grey-curved.jpg', PHOTO + 'pool-green-terrace.jpg', PHOTO + 'pool-elegance.jpg', PHOTO + 'pool-textured-adriatic-blue.jpg'],
      aboutTitle: 'What site lining is', about: SITE_ABOUT,
      timelineHeading: 'From survey to swimming', timelineIntro: 'Site lining usually takes three to five days on site, depending on the size and shape of the pool and its steps. Stock membranes arrive quickly; made-to-order finishes can take a few weeks.',
      steps: [
        { title: 'Accept and survey', text: 'Sign online, then we survey the pool and order your membrane.' },
        { title: 'Drain and strip', text: 'We drain the pool safely and remove the old liner or finish.' },
        { title: 'Prepare the shell', text: 'High spots ground back, cracks and hollows filled, and any repairs agreed with you.' },
        { title: 'Underlay and profile', text: 'Geotextile underlay goes down and the fixing profile goes round the top.' },
        { title: 'Lay and weld', text: 'The membrane is laid, cut to fit and hot-air welded, round every step and corner.' },
        { title: 'Seal, fit and fill', text: 'Seams are sealed with liquid PVC, the fittings go back on and the pool is filled.' },
        { title: 'Ready to swim', text: 'We check everything, balance the water and hand the pool back to you.' }
      ],
      goodToKnow: { label: 'Good to know', heading: 'Getting the best from your new membrane', body: 'A plain colour shows everything beneath it, so the shell must be smooth. Patterns and stone finishes are more forgiving.\n\nRegular mosaics look striking but suit straight-sided pools best. On curved or awkward shapes, marbles, stone and random patterns flow better.\n\nWelded seams show as fine lines, sealed with colour-matched or clear liquid PVC. They are part of a site-lined finish, not a fault.\n\nColours look deeper under water. The pool shown in this proposal is a guide; ask us for samples of the real membrane.\n\nSome finishes are made to order, which can add to the lead time. We confirm dates when you accept.', image: PHOTO + 'steps-blue-stone.jpg', side: 'left' },
      faqs: SITE_FAQS
    });
    return linerStarter('QTPL-STARTER-SITE-LINER', 'Site lining', 'A visual brochure for a pool lined on site: the customer chooses one finish (with its price level), an optional waterline border, different walls and anti-slip steps if they like, and sees them on a 3D pool and on real lined pools. Fitting is included; set a price for each level. Then choose Quote steps, Save as a template to keep them.', pages, sections,
      ['A seamless finish, welded in place in your pool.', 'Your private proposal from Pool Bros: choose your finish, see it on your pool, and know exactly what it costs.', PHOTO + 'hero-curved-steps.jpg']);
  }

  // "Bag liner or site lining": both packages in one proposal. The customer chooses which (the group marked liner
  // 'type'), and each package's groups carry when: 'type-bag' or 'type-site', so only the chosen one is shown, priced
  // and accepted. Finishing touches are shared.
  function linerChoice(){
    n = 0; ns = 'LINERCHOICE';
    var type = group('Bag liner or site lining?', 'Two ways to reline your pool. Choose one to see its designs and price; you can switch as often as you like before you sign.', 'single', [
      choice('Bag liner', 'A 0.75 mm liner, made to measure in the factory and fitted over a new underlay. The most economical way to make your pool look new.', ['0.75 mm vinyl, made to measure', '10 year pro-rata guarantee on the seams', 'Two to three days on site'], { image: LIB + 'photo-slate-liner-pool.jpg', liner: 'type-bag', selected: true }),
      choice('Site lining', '1.5 to 2 mm reinforced membrane laid and heat-welded in your pool: crease-free, fitted round every step, with anti-slip finishes. The premium, longest-lasting finish.', ['Two to three times thicker', 'Crease-free, follows every step', 'Three to five days on site'], { image: PHOTO + 'steps-green-stone.jpg', liner: 'type-site', badge: 'Premium finish' })
    ], { eyebrow: 'Your choice', liner: 'type', priceMode: 'included', questions: true, columns: 2, style: { columns: 2, width: 'standard', radius: 14, spacing: 18, align: 'left' } });
    var sections = [type].concat(bagGroups({ when: 'type-bag' }), siteGroups({ when: 'type-site' }), [linerExtras()]);
    var pages = linerPages({
      letter: 'There are two ways to reline your pool, and this proposal sets out both so you can choose. A bag liner is made in a factory to your pool\'s measurements and is the most economical. Site lining is a much thicker membrane welded in place in your pool: a tailored, crease-free finish that lasts longer.\n\nChoose one below and the proposal shows its designs and its price, on a pool straight away. You can switch between them as often as you like before you sign, and we are happy to bring samples of both.',
      galleryHeading: 'A new finish changes everything', galleryIntro: 'Plain and calm, or patterned and bold: the finish sets the whole look of your pool.',
      gallery: [PHOTO + 'pool-blue-infinity.jpg', PHOTO + 'steps-green-stone.jpg', PHOTO + 'pool-plain-adriatic-blue.jpg', PHOTO + 'steps-grey-curved.jpg', PHOTO + 'pool-elegance.jpg', LIB + 'photo-slate-liner-pool.jpg'],
      aboutTitle: 'Bag liner or site lining', about: { label: 'Your two options', heading: 'Bag liner or site lining: the difference', body: 'Both give your pool a beautiful new finish. The difference is how they are made, how they fit and how long they last.\n\nBag liner\n• 0.75 mm vinyl, made in the factory to your pool\'s measurements\n• Fitted over a new underlay in two to three days\n• 10 year pro-rata guarantee on the seams\n• Small creases are possible, as it is made off site\n• The most economical way to reline\n\nSite lining\n• 1.5 to 2 mm reinforced membrane, two to three times thicker\n• Laid and heat-welded in your pool, so it fits every step and corner without creases\n• Anti-slip finishes for steps, seats and ledges\n• Fitting included; three to five days on site\n• The premium, longest-lasting finish', image: SITE + 'photo-site-weld-closeup.jpg', side: 'right' },
      timelineHeading: 'From measuring to swimming', timelineIntro: 'A bag liner takes two to three days on site; site lining three to five. Both are ordered once you accept, and we agree the dates with you.',
      steps: [
        { title: 'Accept and measure', text: 'Sign online, then we measure your pool and order your liner or membrane.' },
        { title: 'Test and drain', text: 'We pressure test the pipework, then drain the pool safely.' },
        { title: 'Remove and prepare', text: 'The old liner comes out and we prepare the shell, agreeing any repairs with you.' },
        { title: 'Fit your new finish', text: 'A bag liner goes in over new underlay; site lining is laid and welded in place.' },
        { title: 'Fittings and fill', text: 'Faceplates and seals go back on and the pool is filled.' },
        { title: 'Ready to swim', text: 'We check everything, balance the water and hand the pool back to you.' }
      ],
      goodToKnow: { label: 'Good to know', heading: 'Getting the best from your new finish', body: 'Bag liners are made in the factory to your pool\'s measurements. They are very accurate, but a few millimetres\' difference across a pool can leave small creases. Site lining is fitted in place, so it is crease-free.\n\nPatterns may not line up exactly at seams, and welded seams on site lining show as fine sealed lines. Both are normal and are not faults.\n\nColours look deeper under water. The pool shown in this proposal is a guide; ask us for samples of the real thing.\n\nWe fit bag liners when it is 10°C or warmer, so the vinyl stretches correctly.', image: PHOTO + 'steps-blue-stone.jpg', side: 'left' },
      faqs: [
        SITE_FAQS[0],
        { q: 'Which lasts longer?', a: 'Site lining. A 0.75 mm bag liner typically lasts 10 to 15 years with good care; reinforced membrane is two to three times thicker and often lasts 15 years or more.' },
        { q: 'How long will the pool be out of use?', a: 'Two to three days on site for a bag liner, three to five for site lining, plus the time to fill.' },
        { q: 'Can I see the designs in real life?', a: 'Yes. We are happy to bring samples of both so you can see and feel the real thing.' },
        SITE_FAQS[5]
      ]
    });
    return linerStarter('QTPL-STARTER-LINER-CHOICE', 'Bag liner or site lining', 'Both ways to reline in one visual brochure: the customer chooses a bag liner or site lining and sees only that package, its designs on a 3D pool and real lined pools, and its price, and can switch before signing. Add your prices for both, then choose Quote steps, Save as a template to keep them.', pages, sections,
      ['Your pool, relined: bag liner or site lining.', 'Your private proposal from Pool Bros: compare both ways to reline your pool, choose your design, see it on your pool, and know exactly what each costs.', PHOTO + 'pool-white-arch.jpg']);
  }

  // ---------- v1.171 Automatic pool covers ----------
  // Makers, shown by name to customers (owner's choice): Coverstar automatic safety covers (fabric on a roller,
  // in guides) and three slatted covers: Roldeck, Aquadeck and HeatForm (v1.174: HeatForm's in-pool Tidal range and
  // freestanding Wave are one maker, supplied by Lighthouse Pools; supplier names stay in staff-only fields). The customer chooses the cover, then only that cover's colours, ways of
  // fitting, finish over the roller and extras show (when: 'cover-…'); the 3D pool draws the cover as chosen
  // (section.cover and option.cover). Every price starts at nothing: the cover's price goes on its choice, and any
  // fitting, finish or extra that costs more on its own option. Photos from the makers' brochures, cropped clear of
  // logos and words; photos the brochures credit to other pool companies are not used. Diagrams are our own.
  var COV = '/assets/quote-library/covers/';
  var COVER_INTRO = 'A cover keeps the heat in and the leaves out, and an automatic cover opens and closes at the turn of a key.';
  // [file, plain name, maker's colour name, hex]
  var FABRICS = [['navy-blue', 'Navy blue', 'Navy Blue', '#34445c'], ['royal-blue', 'Royal blue', 'Royal Blue', '#32407e'], ['light-blue', 'Light blue', 'Light Blue', '#3482c3'], ['forest-green', 'Forest green', 'Forest Green', '#3e5b4c'], ['aqua', 'Aqua', 'Aqua', '#00838e'], ['tan', 'Tan', 'Tan', '#c6b48d'], ['mocha', 'Mocha', 'Mocha', '#78624f'], ['light-grey', 'Light grey', 'Light Grey', '#a9b3b0'], ['charcoal', 'Charcoal', 'Charcoal', '#556266'], ['black', 'Black', 'Black', '#40413a']];
  // [file, name, cover (kind:hex:material; pvcx = not for the freestanding Easy Cover), maker's slat name, badge]
  var SLATS = [
    ['slat-pvc-white', 'White', 'slat:#f2f3f1:pvc', 'PVC50 White', 'Solid · PVC'],
    ['slat-pvc-grey', 'Grey', 'slat:#c3c8cc:pvc', 'PVC50 Grey', 'Solid · PVC'],
    ['slat-pvc-cream', 'Cream', 'slat:#efe6cc:pvc', 'PVC50 Cream', 'Solid · PVC'],
    ['slat-pvc-blue', 'Light blue', 'slat:#a9d9ef:pvcx', 'PVC50 Blue', 'Solid · PVC'],
    ['slat-pvc-clear-blue', 'Clear blue', 'clear:#8fc0ea:pvcx', 'PVC50 Transparent Blue', 'See-through · PVC'],
    ['slat-pvc-clear-blue-solar', 'Clear blue solar', 'solar:#2d4a7e:pvcx', 'PVC50 Transparent Blue Solar', 'Solar · PVC'],
    ['slat-crystal-clear', 'Crystal clear', 'clear:#dfe6ea:pc', 'Crystal Clear Eclipse (PC60)', 'See-through · polycarbonate'],
    ['slat-ocean', 'Ocean blue', 'clear:#6aa2d6:pc', 'Ocean Eclipse (PC60)', 'See-through · polycarbonate'],
    ['slat-lagoon', 'Lagoon green', 'clear:#45b3a6:pc', 'Lagoon Eclipse (PC60)', 'See-through · polycarbonate'],
    ['slat-blue-solar', 'Blue solar', 'solar:#33509a:pc', 'Solar Eclipse Blue', 'Solar · polycarbonate'],
    ['slat-transparent-solar', 'Smoke solar', 'solar:#3a3d42:pc', 'Solar Eclipse Transparent', 'Solar · polycarbonate'],
    ['slat-volcano-grey', 'Volcano grey solar', 'solar:#2b2e33:pc', 'Solar Eclipse Volcano Grey', 'Solar · polycarbonate'],
    ['slat-alu-look', 'Aluminium look solar', 'solar:#8b9196:pc', 'Solar Eclipse Alu-look', 'Solar · polycarbonate']
  ];
  var DECKS = [['antique-oak', 'Antique oak'], ['brushed-basalt', 'Brushed basalt'], ['burnt-cedar', 'Burnt cedar'], ['golden-oak', 'Golden oak'], ['limed-oak', 'Limed oak'], ['coppered-oak', 'Coppered oak'], ['jarrah', 'Jarrah'], ['smoked-oak', 'Smoked oak']];
  // v1.174 Aquadeck (made in the Netherlands): 8 polycarbonate and 2 PVC slats. [file, name, cover, maker's name, badge]
  var AQ_SLATS = [
    ['aq-slat-pvc-white', 'White', 'slat:#f1f2f0:pvc', 'PVC White', 'Solid · PVC'],
    ['aq-slat-pvc-grey', 'Grey', 'slat:#a9aeb8:pvc', 'PVC Grey', 'Solid · PVC'],
    ['aq-slat-transparent', 'Clear', 'clear:#e3e8ea:pc', 'PC Transparent', 'See-through · polycarbonate'],
    ['aq-slat-solar', 'Solar', 'solar:#2a2c2f:pc', 'PC Solar', 'Solar · polycarbonate'],
    ['aq-slat-graphite-solar', 'Graphite solar', 'solar:#3b3c3e:pc', 'PC Graphite Solar', 'Solar · polycarbonate'],
    ['aq-slat-platinum-solar', 'Platinum solar', 'solar:#a39b90:pc', 'PC Platinum Solar', 'Solar · polycarbonate'],
    ['aq-slat-metallic-solar', 'Metallic solar', 'solar:#a6acb1:pc', 'PC Metallic Solar', 'Solar · polycarbonate'],
    ['aq-slat-cobalt', 'Cobalt blue', 'clear:#1f3a7a:pc', 'PC Cobalt', 'See-through colour · polycarbonate'],
    ['aq-slat-emerald', 'Emerald green', 'clear:#17604b:pc', 'PC Emerald', 'Limited edition · polycarbonate'],
    ['aq-slat-gold', 'Gold', 'slat:#6a5442:pc', 'PC Gold', 'Limited edition · polycarbonate']
  ];
  // v1.174 HeatForm (made in Britain): the same slats for the Tidal and the Wave.
  var HF_SLATS = [
    ['hf-slat-white', 'White', 'slat:#f2f3f1:pvc', 'White PVC', 'Solid · PVC'],
    ['hf-slat-grey', 'Grey', 'slat:#a7b2b3:pvc', 'Grey PVC', 'Solid · PVC'],
    ['hf-slat-beige', 'Beige', 'slat:#ece6d3:pvc', 'Beige PVC', 'Solid · PVC'],
    ['hf-slat-blue', 'Blue', 'slat:#7fcbe3:pvc', 'Blue PVC', 'Solid · PVC'],
    ['hf-slat-solar', 'Solar', 'solar:#2b2e33:pc', 'Solar PC', 'Solar · polycarbonate'],
    ['hf-slat-alu', 'Aluminium look', 'slat:#8e959b:pc', 'Alu PC', 'Aluminium look · polycarbonate'],
    ['hf-slat-bluepc', 'Blue see-through', 'clear:#2f6f9e:pc', 'Blue PC – Premium', 'See-through · polycarbonate'],
    ['hf-slat-clear', 'Clear', 'clear:#dfe6ea:pc', 'Transparent PC – Premium', 'See-through · polycarbonate']
  ];
  var WAVE_STANDS = [['white', 'White', '#f2f2f0'], ['anthracite', 'Anthracite', '#4b4f54'], ['light-grey', 'Light grey', '#cfd3d6'], ['sand', 'Sand', '#e6d9c3']];
  var HF = 'Lighthouse Pools';
  var COV_WIDE = { columns: 2, style: { columns: 2, width: 'standard', radius: 14, spacing: 18, align: 'left' } };
  function coverSwatches(title, intro, part, options, when){
    return group(title, intro, 'single', options, { eyebrow: 'Your cover', layout: 'swatches', cover: part, priceMode: 'included', questions: false, when: when, columns: 4, style: { columns: 4, width: 'wide', radius: 12, spacing: 12, align: 'left' } });
  }
  // The cover itself. manual: the pool build offers a simple floating cover too.
  function coverTypeGroup(manual){
    var opts = [
      choice('Coverstar automatic safety cover', 'A strong fabric cover that runs in guides along both sides of the pool and rolls away at the turn of a key. Closed, it keeps children and pets out of the water and meets the French safety standard NF P90-308.', ['Keeps children and pets out of the pool', 'Up to 70% less heating and chemicals, up to 90% less evaporation', '20 year warranty on the mechanism'], { image: COV + 'coverstar-grey.jpg', tier: 'cover-safety', cover: 'safety', badge: 'Safety cover', supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Coverstar automatic safety cover', selected: !manual }),
      choice('Roldeck automatic slatted cover', 'Hollow slats that float on the water and roll up at the end of the pool: a sleek finish that keeps the heat in, in 13 colours including see-through and solar slats that warm the water.', ['Up to 70% energy saving', '13 slat colours, including solar and see-through', 'Can be hidden completely below the water'], { image: COV + 'roldeck-garden-blue.jpg', tier: 'cover-slatted', cover: 'slatted', badge: 'Slatted cover', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Roldeck slatted cover' }),
      choice('Aquadeck automatic slatted cover', 'Slats made to measure in the Netherlands, in ten colours of PVC or polycarbonate, with anti-algae slats that rinse themselves every time the cover moves. On the paving, freestanding, or hidden in a niche, the wall or the floor.', ['5 year warranty on the equipment and slats', '10 slat colours, including solar slats', 'Eight ways to fit it, on show or hidden'], { image: COV + 'aq-garden.jpg', tier: 'cover-aquadeck', cover: 'slatted', badge: 'Slatted cover', supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'Aquadeck slatted cover' }),
      choice('HeatForm automatic slatted cover', 'Designed and made in Britain: the Tidal is hidden in the pool at one end, and the Wave stands on the paving with built-in colour lights and a solar option. Remote control as standard.', ['Made in Britain', 'In the pool (Tidal) or freestanding (Wave)', 'Remote control as standard'], { image: COV + 'tidal-infinity.jpg', tier: 'cover-heatform', cover: 'slatted', badge: 'Slatted cover', supplierSnapshot: HF, supplierSkuSnapshot: 'HeatForm slatted cover' })
    ];
    if (manual) opts.unshift(choice('Floating insulated cover with roller', 'A thick insulated cover on a roller at the pool end, put on and taken off by hand.', ['Keeps heat in', 'Simple to use', 'The most economical cover'], { tier: 'cover-manual', cover: 'manual', selected: true }));
    return group('Pool cover', COVER_INTRO + ' Choose the cover to see its colours, how it is fitted and what is included.', 'single', opts, Object.assign({ eyebrow: 'Your cover', cover: 'type' }, COV_WIDE));
  }
  function coverGroups(){
    var fit = function(title, desc, benefits, image, key, extra){ return choice(title, desc, benefits, Object.assign({ image: COV + image, cover: 'fit:' + key }, extra || {})); };
    return [
      coverSwatches('Your cover colour', 'Ten colours of Ultra Guard III fabric, with colour-matched heat-sealed webbing. Colours look deeper on the water; we can show you samples.', 'colour',
        FABRICS.map(function(f, i){ return choice(f[1], '', [], { image: COV + 'fabric-' + f[0] + '.svg', cover: 'fabric:' + f[3], selected: i === 8, supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Ultra Guard III fabric – ' + f[2] }); }), 'cover-safety'),
      coverSwatches('Your slat colour', 'Solid slats, see-through slats that glow when the pool lights are on, and solar slats that warm the water from the first rays of sun. PVC slats are 50 mm wide; polycarbonate slats are 60 mm, tougher in hail and storms and more resistant to heat.', 'colour',
        SLATS.map(function(s, i){ return choice(s[1], '', [], { image: COV + s[0] + '.jpg', cover: s[2], badge: s[4], selected: i === 0, supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Slats – ' + s[3] }); }), 'cover-slatted'),
      group('How your cover is fitted', 'Where the roller goes sets the look of the pool end. We confirm what suits your pool when we survey it.', 'single', [
        fit('Hidden under the coping', 'The neatest finish for rectangular pools. The guides are built into the pool wall while the pool is built, so they are virtually hidden, and the roller sits in a dry pit at the end under a lid of your choice.', ['Guides virtually invisible', 'The neatest finish', 'Built in while the pool is built'], 'fit-coping.svg', 'coping', { badge: 'Neatest finish', selected: true, supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Under coping (encapsulated) guide' }),
        fit('Roller in a pit, guides on the coping', 'Suits existing and shaped pools. A dry pit is built at the end of the pool for the roller, with a lid for access; the guides sit on top of the coping or flush with it.', ['Suits existing pools', 'Roller out of sight', 'Easy access for servicing'], 'fit-pit.svg', 'pit', { supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Top or flush guide, recessed pit mount roller' }),
        fit('Roller on the paving', 'Fitted to an existing pool with no changes to the surround, as long as it is solid and level. The roller sits on the paving at the end, with white housings over its mechanisms, and the guides sit on the coping.', ['No building work', 'Quickest to fit', 'Ideal for existing pools'], 'fit-deck.svg', 'deck', { badge: 'No building work', supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Top or flush guide, deck mount roller' }),
        fit('Under-guide track', 'A deck-mounted system with the guides tucked under the coping: ideal for existing pools, shaped pools and pools with a step bay. We check the paving at the roller end so the cover runs cleanly.', ['Guides tucked out of sight', 'Suits shaped pools and step bays', 'For liner and tiled pools'], 'fit-underguide.svg', 'underguide', { supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Encapsulated under guide track' })
      ], Object.assign({ eyebrow: 'Your cover', cover: 'fit', priceMode: 'full', when: 'cover-safety' }, COV_WIDE)),
      group('How your cover is fitted', 'Where the roller goes sets the look of the pool end. Some ways suit new pools, others existing ones; we confirm what suits yours when we survey it.', 'single', [
        fit('Easy Cover, freestanding', 'An electric cover on two consoles at the pool end, opened and closed with a key switch. Quick to fit to new and existing pools up to 12 x 6 m, with no building work.', ['No building work', 'Quickest to fit', 'For pools up to 12 x 6 m'], 'roldeck-above-ground.jpg', 'above', { badge: 'Quickest to fit', selected: true, supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Easy Cover Basic' }),
        fit('Easy Cover Solar, freestanding', 'As the Easy Cover, but run by a solar panel, so no cable is needed. Touch keys send it to the right end point every time, with a key switch for safety.', ['No cable needed', 'No building work', 'For pools up to 12 x 6 m'], 'fit-above-solar.svg', 'above-solar', { supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Easy Cover Solar' }),
        fit('Below the pool floor', 'For new pools: the roller sits in a pit below the floor at the end of the pool, behind a fixed fibreglass panel, so nothing shows above the water.', ['Completely hidden', 'Clean architectural look', 'For new pools'], 'fit-floor.svg', 'floor', { badge: 'Completely hidden', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Built in below floor, fixed lid' }),
        fit('In a cave in the end wall', 'The roller is built into the end wall of the pool, behind a hinged fibreglass panel that lifts for servicing. Ideal for deck-level pools.', ['Hidden below the water', 'Panel lifts for servicing', 'For new pools'], 'fit-cave.svg', 'cave', { supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Recessed in a cave, hinged front panel' }),
        fit('In the pool, under a bench', 'Ideal for existing pools: the roller is fitted in the pool at one end and hidden by a fibreglass bench you can sit on.', ['Ideal for existing pools', 'Makes a seat in the pool', 'Nothing on the paving'], 'fit-bench.svg', 'bench', { supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'In-pool roller, bench panels' }),
        fit('In a pit beside the pool', 'The roller sits in a pit behind the end wall on cantilever brackets, and the slats pass through a slot at the waterline. Nothing shows on the paving.', ['Nothing on the paving', 'Roller out of the water', 'For new pools'], 'fit-letterbox.svg', 'letterbox', { supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Below ground in pit, cantilever brackets (letter box)' })
      ], Object.assign({ eyebrow: 'Your cover', cover: 'fit', priceMode: 'full', when: 'cover-slatted' }, COV_WIDE)),
      group('Over the roller', 'How the roller end is finished. A pit can have a lid, trays that carry your paving, or composite decking; a roller on the paving has white housings.', 'single', [
        choice('Aluminium lid', 'A flat aluminium lid over the pit that lifts off for servicing.', ['Hard-wearing', 'Easy access'], { image: COV + 'lid-aluminium.svg', cover: 'lid:alu', tier: 'lid-alu', selected: true, supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Aluminium flat pit lid' }),
        choice('Trays carrying your paving', 'Shallow trays carry your coping or paving over the pit, so the surround runs unbroken to the end of the pool.', ['Paving runs unbroken', 'Almost invisible'], { image: COV + 'coverstar-sandstone.jpg', cover: 'lid:tray', tier: 'lid-tray', supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Pit lid trays for coping stones' }),
        choice('Composite decking', 'A composite decking lid in a choice of eight colours, to match a deck or stand out from the paving.', ['Eight colours', 'Warm underfoot'], { image: COV + 'coverstar-decking.jpg', cover: 'lid:deck', tier: 'lid-deck', supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Composite decking pit lid' }),
        choice('White housings', 'For a roller on the paving: two white fibreglass housings cover the mechanisms at each end.', ['For a roller on the paving'], { image: COV + 'fit-deck.svg', cover: 'lid:housing', tier: 'lid-housing', supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Deck mount fibreglass housings' })
      ], Object.assign({ eyebrow: 'Your cover', cover: 'lid', priceMode: 'full', when: 'cover-safety' }, COV_WIDE)),
      coverSwatches('Decking colour', 'Eight colours of composite decking for the lid. We can bring samples.', 'deck',
        DECKS.map(function(d, i){ return choice(d[1], '', [], { image: COV + 'deck-' + d[0] + '.jpg', cover: 'deck', selected: i === 1, supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Composite decking – ' + d[1] }); }), 'cover-safety lid-deck'),
      coverSwatches('Colour of the roller housing', 'The fibreglass panels that hide the roller in a cave, under the floor or under a bench, and the Easy Cover consoles. Any RAL colour can be made to order.', 'panel', [
        choice('White and light blue', '', [], { image: COV + 'panel-white-light-blue.svg', cover: 'panel:#f3f6f7', selected: true, badge: 'Standard', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Fibreglass panel – white/light blue' }),
        choice('Blue', '', [], { image: COV + 'panel-blue.svg', cover: 'panel:#4d86c3', badge: 'Standard', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Fibreglass panel – blue' }),
        choice('Light grey', '', [], { image: COV + 'panel-light-grey.svg', cover: 'panel:#d2d6d9', badge: 'Standard', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Fibreglass panel – light grey' }),
        choice('Your choice of RAL colour', '', [], { image: COV + 'panel-ral.svg', cover: 'panel:#7d7f82', badge: 'Made to order', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Fibreglass panel – RAL colour (state RAL)' })
      ], 'cover-slatted'),
      group('Add to your cover', 'Optional extras. Add any that suit you.', 'multi', [
        choice('Hidden leading edge bar', 'The bar along the front of the cover can be hidden completely on most fittings. The pool and pit need preparing for it, so tell us early.', ['A completely clean look'], { image: COV + 'coverstar-garden.jpg', cover: 'extra:hidden-edge', supplierSnapshot: 'Coverstar', supplierSkuSnapshot: 'Concealed leading edge bar' }),
        choice('Annual cover service', 'Coverstar asks for a service every year, like a car: we clean the guides, lubricate the pulleys and check every moving part, so the cover keeps running smoothly.', ['Keeps the warranty in good standing', 'Cover runs smoothly'], { image: COV + 'coverstar-open.jpg', cover: 'extra:service', recommended: true })
      ], { eyebrow: 'Add to your cover', cover: 'extras', when: 'cover-safety', columns: 2, style: { columns: 2, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      group('Add to your cover', 'Optional extras. Add any that suit you.', 'multi', [
        choice('Safety straps and end-wall lock', 'A slatted cover is not a safety cover on its own. With a safety ledge built into the pool, straps and a lock in the end wall it can meet the French safety standard NF P90-308.', ['Extra peace of mind with children and pets'], { image: COV + 'roldeck-slats-closeup.jpg', cover: 'extra:straps', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'Safety straps and end wall safety lock' }),
        choice('S-Switch control with display', 'Open and close the cover, switch the pool lights and see the time and water temperature, with a lock that sets itself after 15 minutes.', ['One switch for cover and lights', 'Locks itself'], { image: COV + 'roldeck-indoor-clear.jpg', cover: 'extra:sswitch', supplierSnapshot: 'Roldeck', supplierSkuSnapshot: 'S-Switch control' }),
        choice('Annual cover service', 'We check the slats, roller, motor and controls every year and clean the cover, so it keeps running smoothly.', ['Cover runs smoothly', 'Problems caught early'], { image: COV + 'roldeck-slats-macro.jpg', cover: 'extra:service', recommended: true })
      ], { eyebrow: 'Add to your cover', cover: 'extras', when: 'cover-slatted', columns: 3, style: { columns: 3, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      group('What is included: Coverstar', 'Everything below comes with your Coverstar cover and our installation.', 'locked', [
        choice('Your cover, complete', 'Ultra Guard III fabric with colour-matched heat-sealed webbing and Powerflex diamond braid ropes; guides, pulleys, sliders and bump stops; the roller, leading edge and complete drive mechanism; a UK-made hydraulic power pack; pit brackets and the lid or housings you choose; and a pump to clear rain water from the closed cover.', ['20 year warranty on the mechanism', '7 year fabric warranty (3 years in full, then pro-rata)', '2 year no-break warranty on the ropes'], { image: COV + 'coverstar-planters.jpg', selected: true }),
        choice('Fitted, tested and handed over', 'Our installers fit the cover, set it up and test it open and closed. The key switch goes where you can see both ends of the pool, and we show you how to use and care for it safely, with the maker\'s homeowner guide.', ['One team from survey to handover', 'Shown how to use it safely'], { image: COV + 'coverstar-open.jpg', selected: true })
      ], Object.assign({ eyebrow: 'Included in your price', cover: 'included', priceMode: 'included', when: 'cover-safety' }, COV_WIDE)),
      group('What is included: Roldeck', 'Everything below comes with your Roldeck cover and our installation.', 'locked', [
        choice('Your cover, complete', 'Slats made to the millimetre for your pool, checked at the factory in Belgium and delivered with every part needed; the roller, motor and fittings for the way you choose; the panels or consoles in your colour; and a key switch or control.', ['Made to measure for your pool', 'Slat warranty: 5 years for PVC, 7 years for polycarbonate (2 years in full, then reducing)', 'Made by Roldeck since 1973'], { image: COV + 'roldeck-garden-blue.jpg', selected: true }),
        choice('Fitted, tested and handed over', 'Our installers fit the cover, set its end points and test it open and closed, then show you how to use and care for it. Never let anyone walk on a slatted cover.', ['One team from survey to handover', 'Shown how to use it safely'], { image: COV + 'roldeck-slats-macro.jpg', selected: true })
      ], Object.assign({ eyebrow: 'Included in your price', cover: 'included', priceMode: 'included', when: 'cover-slatted' }, COV_WIDE))
    ].concat(aquadeckGroups(fit), heatformGroups(fit));
  }
  // v1.174 Aquadeck: colours, eight ways of fitting (The Edge has its own housing colours), extras and what is included.
  function aquadeckGroups(fit){
    var aq = function(o){ return Object.assign({ supplierSnapshot: 'Aquadeck' }, o); };
    return [
      coverSwatches('Your slat colour', 'Ten colours in two materials. Polycarbonate is tougher, resists hail and lasts longer, and the solar colours warm the water from the sun; PVC is the economical choice. Both suit covers up to 7 m wide.', 'colour',
        AQ_SLATS.map(function(s, i){ return choice(s[1], '', [], { image: COV + s[0] + '.jpg', cover: s[2], badge: s[4], selected: i === 0, supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'Slats – ' + s[3] }); }), 'cover-aquadeck'),
      group('How your cover is fitted', 'On the paving for an existing pool, or hidden away when the pool is built. We confirm what suits your pool when we survey it.', 'single', [
        fit('Above the pool, top mount', 'The roller sits on the paving at the end of the pool under a neat housing. The simplest way to add a cover to an existing pool.', ['No building work', 'Ideal for existing pools', 'A neat housing over the roller'], 'aq-fit-topmount.jpg', 'aq-top', aq({ badge: 'Ideal for existing pools', selected: true, supplierSkuSnapshot: 'Above pool (top mount) with cover' })),
        fit('The Edge, freestanding', 'A stylish freestanding cover in black, silver or umber grey, with optional lighting and remote control. For pools up to 15 x 6 m.', ['No building work', 'Optional lighting', 'For pools up to 15 x 6 m'], 'aq-edge.jpg', 'aq-edge', aq({ tier: 'aq-edge', supplierSkuSnapshot: 'The Edge' })),
        fit('On the pool floor, in a corner cover', 'The roller sits on the floor at the end of the pool inside a corner cover that clicks firmly into a stainless steel frame. An opening in it stops dirt collecting. Suits existing pools too.', ['Suits existing pools', 'Clicks firmly in place', 'Stops dirt collecting'], 'aq-fit-corner.jpg', 'aq-corner', aq({ supplierSkuSnapshot: 'On the bottom with corner cover' })),
        fit('In a niche at the end', 'A niche is built at the end of the pool and the cover sits in it out of sight. Pool water flows through the niche to keep it clean, and you can swim the full length of the pool.', ['Out of sight', 'The full length of the pool to swim', 'Kept clean by the pool water'], 'aq-fit-niche.jpg', 'aq-niche', aq({ badge: 'Hidden', supplierSkuSnapshot: 'In a niche' })),
        fit('In the wall', 'The cover is hidden in the end wall behind a PVC protective plate, with an opening below it so dirt can escape. You keep the full length of the pool.', ['Hidden in the wall', 'The full length of the pool to swim', 'Planned with the pool build'], 'aq-fit-wall.jpg', 'aq-wall', aq({ supplierSkuSnapshot: 'In the wall' })),
        fit('Below the pool floor', 'Built into the floor at the end of the pool: the slats rise through a slot in the floor, so nothing shows and you keep the full length of the pool.', ['Completely hidden', 'The full length of the pool to swim', 'Planned with the pool build'], 'aq-fit-bottom.jpg', 'aq-floor', aq({ badge: 'Completely hidden', supplierSkuSnapshot: 'In the bottom' })),
        fit('Behind a lounger', 'The cover sits on the pool floor behind a dividing wall, topped with a PVC lounger plate that clicks into a stainless steel frame: a shallow terrace to sit or play on.', ['A shallow terrace in the water', 'Ideal for children and relaxing', 'Planned with the pool build'], 'aq-fit-lounger.jpg', 'aq-lounger', aq({ supplierSkuSnapshot: 'Lounger' })),
        fit('Under an underwater terrace', 'A dividing wall and a stainless steel beam, tiled to match the pool, make a shallow terrace; the cover rises behind the beam.', ['Tiled to match the pool', 'A shallow terrace in the water', 'Planned with the pool build'], 'aq-fit-terrace.jpg', 'aq-terrace', aq({ supplierSkuSnapshot: 'Under water terrace' }))
      ], Object.assign({ eyebrow: 'Your cover', cover: 'fit', priceMode: 'full', when: 'cover-aquadeck' }, COV_WIDE)),
      coverSwatches('Colour of The Edge', 'The housing of The Edge comes in three colours.', 'panel', [
        choice('Black', '', [], { image: COV + 'panel-black.svg', cover: 'panel:#2b2d30', selected: true, supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'The Edge – black' }),
        choice('Silver', '', [], { image: COV + 'panel-silver.svg', cover: 'panel:#c4c9cd', supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'The Edge – silver' }),
        choice('Umber grey', '', [], { image: COV + 'panel-umber-grey.svg', cover: 'panel:#6b6560', supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'The Edge – umber grey' })
      ], 'cover-aquadeck aq-edge'),
      group('Add to your cover', 'Optional extras. Add any that suit you.', 'multi', [
        choice('Safety handle below the waterline', 'A handle just below the water at the end of the pool, to hold on to.', ['Something to hold on to'], { image: COV + 'aq-corner.jpg', cover: 'extra:handle', supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'Safety handle below waterline' }),
        choice('Lighting for The Edge', 'For The Edge: lighting built into the housing, so the pool end glows after dark.', ['Glows after dark'], { image: COV + 'aq-edge.jpg', cover: 'extra:edge-light', supplierSnapshot: 'Aquadeck', supplierSkuSnapshot: 'The Edge – LED lighting' }),
        choice('Annual cover service', 'We check the slats, roller, motor and controls every year and clean the cover, so it keeps running smoothly.', ['Cover runs smoothly', 'Problems caught early'], { image: COV + 'aq-aerial.jpg', cover: 'extra:service', recommended: true })
      ], { eyebrow: 'Add to your cover', cover: 'extras', when: 'cover-aquadeck', columns: 3, style: { columns: 3, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      group('What is included: Aquadeck', 'Everything below comes with your Aquadeck cover and our installation.', 'locked', [
        choice('Your cover, complete', 'Slats made to measure in the Netherlands, welded and sealed so no water gets in, with anti-algae slats that rinse themselves each time the cover opens or closes; the roller, motor and fittings for the way you choose; and a key switch. It can always be opened and closed by hand as well as electrically.', ['5 year warranty on the equipment and slats', 'Made in about 14 working days', 'Over 25 years making covers'], { image: COV + 'aq-corner.jpg', selected: true }),
        choice('Fitted, tested and handed over', 'Our installers fit the cover, set its end points and test it open and closed, then show you how to use and care for it. Never let anyone walk on a slatted cover.', ['One team from survey to handover', 'Shown how to use it safely'], { image: COV + 'aq-aerial.jpg', selected: true })
      ], Object.assign({ eyebrow: 'Included in your price', cover: 'included', priceMode: 'included', when: 'cover-aquadeck' }, COV_WIDE))
    ];
  }
  // v1.174 HeatForm: one maker for the in-pool Tidal range and the freestanding Wave (whose end stands have colours).
  function heatformGroups(fit){
    var hf = function(o){ return Object.assign({ supplierSnapshot: HF }, o); }, tidal = ['Motor inside the roller', 'Nothing on the paving'];
    return [
      coverSwatches('Your slat colour', 'Solid PVC slats, or polycarbonate: solar slats that warm the water, an aluminium look, or see-through blue or clear. The standard slat is 60 x 14 mm with three sealed air chambers; the premium slat is 67.5 x 16.5 mm with four, and keeps more heat in.', 'colour',
        HF_SLATS.map(function(s, i){ return choice(s[1], '', [], { image: COV + s[0] + '.jpg', cover: s[2], badge: s[4], selected: i === 0, supplierSnapshot: HF, supplierSkuSnapshot: 'HeatForm slats – ' + s[3] }); }), 'cover-heatform'),
      group('How your cover is fitted', 'The Tidal is hidden in the pool at one end, with its motor inside the roller, so nothing shows on the paving. The Wave stands on the paving, with no building work. We confirm what suits your pool when we survey it.', 'single', [
        fit('Tidal Simple', 'The roller sits on the pool floor at the end, under a beam at the waterline. The simplest way to hide a cover in the pool.', ['The simplest in-pool fitting'].concat(tidal), 'tidal-fit-simple.jpg', 'tidal-simple', hf({ badge: 'Simplest', selected: true, supplierSkuSnapshot: 'HF Tidal Simple' })),
        fit('Tidal Bench', 'The roller sits inside a bench at the end of the pool: a seat in the water, with the cover out of sight.', ['Makes a seat in the pool'].concat(tidal), 'tidal-fit-bench.jpg', 'tidal-bench', hf({ supplierSkuSnapshot: 'HF Tidal Bench' })),
        fit('Tidal Beach', 'The roller sits behind a wall at the end of the pool, built in alongside the pool’s steps.', ['Built in with the steps'].concat(tidal), 'tidal-fit-beach.jpg', 'tidal-beach', hf({ supplierSkuSnapshot: 'HF Tidal Beach' })),
        fit('Tidal Classic', 'The roller has its own compartment at the end of the pool, behind a dividing wall, under a beam at the waterline.', ['Roller out of sight'].concat(tidal), 'tidal-fit-classic.jpg', 'tidal-classic', hf({ supplierSkuSnapshot: 'HF Tidal Classic' })),
        fit('Tidal Cave', 'The roller is set into a recess low in the end wall, under a beam at the waterline, so it takes up very little of the pool.', ['Takes up little of the pool'].concat(tidal), 'tidal-fit-cave.jpg', 'tidal-cave', hf({ supplierSkuSnapshot: 'HF Tidal Cave' })),
        fit('Wave, freestanding', 'The Wave stands on the paving at the end of the pool between two end stands, with the motor inside an all stainless steel roller and colour lights built in. For pools up to 12 x 6 m.', ['No building work', 'Colour lights built in', 'For pools up to 12 x 6 m'], 'wave-electric-stands.jpg', 'wave', hf({ tier: 'hf-wave', badge: 'No building work', supplierSkuSnapshot: 'HeatForm Wave – Electric' })),
        fit('Wave Solar, freestanding', 'As the Wave, with solar panels on the end stand, so no mains cable is needed.', ['No cable needed', 'No building work', 'For pools up to 12 x 6 m'], 'wave-anthracite.jpg', 'wave-solar', hf({ tier: 'hf-wave', supplierSkuSnapshot: 'HeatForm Wave – Solar' }))
      ], Object.assign({ eyebrow: 'Your cover', cover: 'fit', priceMode: 'full', when: 'cover-heatform' }, COV_WIDE)),
      coverSwatches('Colour of the end stands', 'The Wave’s end stands come in four neutral colours to suit any garden.', 'panel',
        WAVE_STANDS.map(function(w, i){ return choice(w[1], '', [], { image: COV + 'wave-stand-' + w[0] + '.jpg', cover: 'panel:' + w[2], selected: i === 1, supplierSnapshot: HF, supplierSkuSnapshot: 'Wave end stands – ' + w[1] }); }), 'cover-heatform hf-wave'),
      group('Add to your cover', 'Optional extras. Add any that suit you.', 'multi', [
        choice('Lighting in both end stands', 'For the Wave: lights built into both end stands as well, so the pool end glows after dark.', ['Glows after dark'], { image: COV + 'wave-white-solar.jpg', cover: 'extra:stand-light', supplierSnapshot: HF, supplierSkuSnapshot: 'Wave – integrated LED in both stands' }),
        choice('Annual cover service', 'We check the slats, roller, motor and controls every year and clean the cover, so it keeps running smoothly.', ['Cover runs smoothly', 'Problems caught early'], { image: COV + 'tidal-deck.jpg', cover: 'extra:service', recommended: true })
      ], { eyebrow: 'Add to your cover', cover: 'extras', when: 'cover-heatform', columns: 2, style: { columns: 2, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      group('What is included: HeatForm', 'Everything below comes with your HeatForm cover and our installation.', 'locked', [
        choice('Your cover, complete', 'Designed and made in Britain by HeatForm to the measurements of your pool: the slats, a roller with the motor built inside it (250 Nm or 500 Nm, to suit your pool), the brackets or end stands for the way you choose, and a remote control.', ['3 year system warranty', '5 year maker’s warranty on the Tidal motor', 'Made in Britain'], { image: COV + 'tidal-deck.jpg', selected: true }),
        choice('Fitted, tested and handed over', 'Our installers fit the cover, set its end points and test it open and closed, then show you how to use and care for it. Never let anyone walk on a slatted cover.', ['One team from survey to handover', 'Shown how to use it safely'], { image: COV + 'wave-white-solar.jpg', selected: true })
      ], Object.assign({ eyebrow: 'Included in your price', cover: 'included', priceMode: 'included', when: 'cover-heatform' }, COV_WIDE))
    ];
  }
  // "Automatic pool cover"
  function poolCover(){
    n = 0; ns = 'POOLCOVER';
    var sections = [coverTypeGroup(false)].concat(coverGroups());
    var pages = [
      page('welcome', 'Cover', {}),
      page('letter', 'Intro letter', { label: 'A note from us', heading: 'Thank you for asking us about a pool cover', body: 'An automatic cover is one of the best things you can add to a pool. It keeps the heat in, the leaves out and, with a safety cover, children and pets out of the water, and it opens and closes at the turn of a key.\n\nThis proposal sets out the covers we recommend, how each would be fitted to your pool and exactly what it costs. Choose a cover and its colour below and you will see it on a pool straight away.', name: '', role: '' }),
      page('gallery', 'Inspiration', { label: 'Inspiration', heading: 'A cover that finishes the pool', galleryIntro: '', intro: 'Fabric or slats, on the paving or hidden away: a cover can be part of the design.', images: [COV + 'coverstar-planters.jpg', COV + 'roldeck-garden-blue.jpg', COV + 'aq-garden.jpg', COV + 'tidal-infinity.jpg', COV + 'coverstar-indoor.jpg', COV + 'roldeck-indoor-clear.jpg', COV + 'aq-aerial.jpg', COV + 'wave-anthracite.jpg', COV + 'coverstar-decking.jpg', COV + 'roldeck-above-ground.jpg'] }),
      page('text', 'Why an automatic cover', { label: 'Why a cover', heading: 'Why an automatic cover pays for itself', body: 'Most of a pool\'s heat is lost from the surface. Covering the water whenever you are not swimming is the single biggest saving you can make.\n\n• Up to 70% less spent on heating\n• Up to 90% less water lost to evaporation\n• Up to 70% fewer chemicals\n• Far less cleaning: leaves and dirt stay out\n• Opens and closes at the turn of a key, so it actually gets used\n• With a Coverstar safety cover, children and pets are kept out of the water\n\nIndoors, a slatted cover also helps control the air in the pool hall, protecting the building.', image: COV + 'roldeck-slats-macro.jpg', side: 'right' }),
      page('text', 'Fabric or slats', { label: 'Two kinds of cover', heading: 'Safety cover or slatted cover: the difference', body: 'Coverstar automatic safety cover\n• Strong fabric, running in guides along both sides of the pool\n• Closed, it keeps children and pets out of the water (NF P90-308)\n• Ten colours; guides can be hidden under the coping\n• 20 year warranty on the mechanism\n\nRoldeck automatic slatted cover\n• Hollow slats that float on the water\n• Thirteen colours, including see-through slats that glow with the pool lights and solar slats that warm the water\n• Can be hidden completely: below the floor, in the end wall or under a bench\n• Not a safety cover on its own; straps and a lock can be added\n\nAquadeck automatic slatted cover\n• Made to measure in the Netherlands, in ten colours of PVC or polycarbonate\n• Anti-algae slats that rinse themselves every time the cover moves\n• On the paving, freestanding (The Edge), or hidden in a niche, the wall or the floor\n• 5 year warranty on the equipment and slats\n\nHeatForm automatic slatted cover\n• Designed and made in Britain\n• Tidal: hidden in the pool at one end, with the motor inside the roller\n• Wave: freestanding on the paving, with colour lights and a solar option\n• Remote control as standard; 3 year system warranty', image: COV + 'coverstar-indoor.jpg', side: 'left' }),
      page('options', 'Your cover', {}),
      page('timeline', 'How we fit your cover', { label: 'The work', heading: 'From survey to first use', intro: 'Covers are made to measure, so we survey first. Fitting usually takes one to two days on site once the cover arrives; built-in pits and guides are done as part of the pool build.', steps: [
        { title: 'Accept and survey', text: 'Sign online, then we survey and measure your pool and where the roller will go.' },
        { title: 'Made to measure', text: 'Your cover is made for your pool and we agree a fitting date with you.' },
        { title: 'Prepare', text: 'Any pit, guides or power supply are prepared, as agreed in your proposal.' },
        { title: 'Fit and test', text: 'We fit the cover, set its end points and test it open and closed.' },
        { title: 'Handover', text: 'We show you how to use and care for it, safely.' }
      ] }),
      page('text', 'Good to know', { label: 'Good to know', heading: 'Getting the best from your cover', body: 'A fabric cover is made with a little slack: it has to lie on the water to be safe, and fabric shrinks over time. Some folds and wrinkles when it is closed are normal.\n\nKeep the cover and guides clean: wash the cover every six months with a non-detergent soap and rinse the guides and pulleys so grit cannot build up. An annual service keeps everything running smoothly.\n\nA slatted cover is not a safety cover unless straps, a lock and a safety ledge are added. Never let anyone walk on a slatted cover.\n\nColours look deeper on the water. The cover shown in this proposal is a guide; we are happy to bring samples.', image: COV + 'coverstar-open.jpg', side: 'left' }),
      page('faqs', 'Questions and answers', { label: 'Questions', heading: 'Questions customers often ask', items: [
        { q: 'Can a cover be fitted to my existing pool?', a: 'Yes. A Coverstar can be fitted with the roller on the paving or in a new pit; a Roldeck as a freestanding Easy Cover or under an in-pool bench; an Aquadeck on top of the paving, as The Edge or in a corner cover on the pool floor; and a HeatForm as the freestanding Wave or an in-pool Tidal. Hidden fittings are easiest while a pool is being built.' },
        { q: 'Is a slatted cover safe to walk on?', a: 'No. A slatted cover is not a safety cover; on a Roldeck, straps and a lock can be added for extra peace of mind. A Coverstar safety cover is designed to keep children and pets out of the water.' },
        { q: 'How much will it save?', a: 'Up to 70% on heating and chemicals and up to 90% of the water lost to evaporation, depending on how often the pool is covered.' },
        { q: 'What do rain and leaves do?', a: 'Leaves stay on top of the cover. On a Coverstar, a pump clears rain water from the closed cover.' },
        { q: 'Does it need servicing?', a: 'Yes, once a year, like a car. We can do it for you.' }
      ] }),
      page('documents', 'Documents', { heading: 'Everything useful, kept with your proposal.', intro: 'The makers\' brochures, colour samples and anything else useful for your cover.' }),
      page('terms', 'Terms', { label: 'Terms', heading: 'Our terms in plain words', body: 'Add your terms here: deposit, when the balance is due, what the site needs (power, a level surround, any pit), access and working hours, and how changes are agreed.' }),
      page('investment', 'Investment', { heading: 'Your investment, clearly set out', intro: 'Your current choices are reflected below. Prices include VAT and relate to this version of your proposal.' }),
      page('acceptance', 'Accept and sign', {})
    ];
    pages.forEach(function(p, i){ p.order = (i + 1) * 10; });
    return { id: 'QTPL-STARTER-POOL-COVER', builtIn: true, name: 'Automatic pool cover', projectType: 'Pool Cover', description: 'A visual brochure for an automatic cover: the customer chooses a Coverstar safety cover or a Roldeck, Aquadeck or HeatForm slatted cover, its colour, how it is fitted and the finish over the roller, and sees it on a 3D pool, open or closed. Add your prices, then choose Quote steps, Save as a template to keep them.', createdAt: '2026-12-17T00:00:00.000Z', pages: pages, sections: sections,
      presentation: { heroTitle: 'An automatic cover, made for your pool.', heroIntro: 'Your private proposal from Pool Bros: choose your cover, see it on your pool, and know exactly what it costs.', heroImage: COV + 'coverstar-planters.jpg', heroImagePosition: 'center', about: 'Pool Bros supplies and fits automatic covers with one team responsible from the survey to the handover.', theme: { style: 'waterline', gradient: 'pool' } },
      poolLayout: { shape: 'rectangle', length: 10, width: 4, shallowDepth: 1.1, deepDepth: 1.8, shallowLength: 3, slopeLength: 3, customPoints: [], components: [], notes: '' }, mediaLibrary: [] };
  }

  // v1.172 Helping customers decide. Package choices get side-by-side comparison rows (from the makers' brochures and
  // this file's own descriptions); colour and finish groups offer samples; the cover and liner choices say they are made
  // to measure; the automatic covers are set to be priced per m² of water, which only applies once a rate is typed.
  var COMPARE = {
    manual: 'Opens and closes: By hand, on a roller\nSafety cover: No\nKeeps the heat in: Yes, insulated\nLooks: A floating foam cover\nPrice: The most economical',
    safety: 'Opens and closes: Key switch, in under a minute\nSafety cover: Yes: keeps children and pets out when closed (NF P90-308)\nKeeps the heat in: Up to 70% less heating\nLooks: Fabric in 10 colours\nHidden away: Guides under the coping, roller in a pit\nWarranty: Mechanism 20 years, fabric 7 years',
    slatted: 'Opens and closes: Key switch\nSafety cover: Only with straps, an end-wall lock and a safety ledge\nKeeps the heat in: Up to 70% energy saving\nLooks: 13 slat colours, including see-through and solar\nHidden away: Below the floor, in the end wall or under a bench\nWarranty: Slats 5 years (PVC) or 7 years (polycarbonate)',
    'cover-aquadeck': 'Opens and closes: Key switch, and by hand if ever needed\nSafety cover: Not on its own; never walk on it\nKeeps the heat in: Solar slats warm the water\nLooks: 10 slat colours, PVC or polycarbonate\nHidden away: In a niche, in the wall, below the floor or behind a lounger\nWarranty: Equipment and slats 5 years',
    'cover-heatform': 'Opens and closes: Remote control as standard\nSafety cover: Not on its own; never walk on it\nKeeps the heat in: Insulated slats; solar slats warm the water\nLooks: 8 slat colours; the Wave has colour lights built in\nHidden away: Tidal in the pool, or the freestanding Wave on the paving\nWarranty: System 3 years; Tidal motor 5 years\nMade: In Britain',
    'type-bag': 'Material: 0.75 mm vinyl\nHow it fits: Made in the factory to your measurements\nCreases: Small creases are possible\nTime on site: Two to three days\nLasts: Typically 10 to 15 years with good care\nGuarantee: 10 year pro-rata on the seams',
    'type-site': 'Material: 1.5 to 2 mm reinforced membrane\nHow it fits: Laid and heat-welded in your pool\nCreases: Crease-free, follows every step\nTime on site: Three to five days\nLasts: Often 15 years or more\nAnti-slip: Anti-slip finishes for steps and ledges'
  };
  function decide(t){
    (t.sections || []).forEach(function(s){
      if (s.layout === 'swatches' && (s.cover || s.liner)) s.samples = true;
      if (s.cover === 'type' || s.liner === 'type' || (t.id === 'QTPL-STARTER-BAG-LINER' && s.liner === 'floor')) s.leadTime = 'Made to measure for your pool, after we measure it.';
      (s.options || []).forEach(function(o){
        var k = s.cover === 'type' ? (COMPARE[o.tier] ? o.tier : o.cover) : s.liner === 'type' ? o.liner : '';
        if (k && COMPARE[k]) o.compare = COMPARE[k];
        if (s.cover === 'type' && (o.cover === 'safety' || o.cover === 'slatted')) o.priceBy = 'area';
      });
    });
    return t;
  }

  var cache = null;
  function list(){ if (!cache) cache = [poolBuild(), bagLiner(), siteLiner(), linerChoice(), poolCover()].map(decide); return JSON.parse(JSON.stringify(cache)); }
  global.PoolShedQuoteStarters = Object.freeze({ list: list, isStarter: function(t){ return !!(t && t.builtIn); } });
})(typeof globalThis !== 'undefined' ? globalThis : window);
