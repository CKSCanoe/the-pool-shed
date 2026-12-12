/* Pool Shed v1.152.0 — Built-in starter templates for Quote Studio.
   "New pool build" is a complete customer brochure for an in-ground pool: cover, letter, about, the full
   specification as choice groups, layout, build stages, what is and is not included, questions, terms,
   investment and signing. Prices are left for you to set ("Make it yours" copies it into your own templates);
   nothing here is a real price. Starter templates cannot be deleted or changed, only used or copied. */
(function(global){
  'use strict';
  var n = 0;
  function id(prefix){ n += 1; return prefix + '-STARTER-' + String(n).padStart(3, '0'); }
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

  function poolBuild(){
    n = 0;
    var sections = [
      group('Pool construction', 'How the pool shell is built. Each method gives a strong, watertight pool; they differ in finish options, shape freedom and build time.', 'single', [
        choice('Block and render with liner', 'Reinforced blockwork walls on a concrete base, rendered smooth and finished with a made-to-measure liner.', ['Proven, durable structure', 'Any rectangular or freeform size', 'Liner can be renewed in years to come'], { selected: true, recommended: true, badge: 'Most chosen' }),
        choice('Insulated panel system', 'Insulated structural panels set on a concrete base, then lined. Quicker on site and keeps heat in.', ['Faster build programme', 'Built-in insulation saves heating', 'Precise, square finish']),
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
      group('Heating', 'How the pool is warmed. We size the heater to your pool, location and how you use it.', 'single', [
        choice('Air source heat pump', 'An efficient heat pump that takes warmth from the air.', ['Low running cost', 'Long swimming season'], { selected: true }),
        choice('Inverter heat pump', 'A variable-speed heat pump that runs quietly and uses even less energy.', ['Very quiet', 'Highest efficiency', 'Gentle on your electricity supply'], { recommended: true, badge: 'Best value to run' }),
        choice('Gas boiler', 'Fast, powerful heating that warms the pool quickly whatever the weather.', ['Fastest heat-up', 'Works in any season']),
        choice('No heating', 'Leave heating out for now; we can allow for it later.', ['Lowest build cost'])
      ]),
      group('Pool cover', 'A cover keeps heat in, debris out and, with an automatic cover, the pool safe.', 'single', [
        choice('Floating insulated cover with roller', 'A thick insulated cover on a roller at the pool end.', ['Keeps heat in', 'Simple to use'], { selected: true }),
        choice('Automatic slatted cover', 'Slats roll out across the water at the turn of a key.', ['One-touch opening', 'Keeps heat in', 'Adds a layer of safety'], { recommended: true }),
        choice('Automatic cover in a hidden pit', 'The slatted cover rolls away into a pit below the floor or behind a wall, out of sight.', ['Invisible when open', 'Clean architectural look'])
      ]),
      group('Lighting', 'Underwater lights bring the pool to life after dark.', 'single', [
        choice('White LED lights', 'Bright, efficient LED lights.', ['Crisp, clear light', 'Long life'], { selected: true }),
        choice('Colour-changing LED lights', 'LED lights with colours and scenes, controlled from a remote or app.', ['Set the mood', 'App control'], { recommended: true })
      ]),
      group('Control and automation', 'Run the pool from your phone, wherever you are.', 'optional', [
        choice('App-controlled pool automation', 'Control pump, heating, lights and cover from one app, with alerts if anything needs attention.', ['Control from anywhere', 'Schedules and alerts', 'Lower running costs'])
      ]),
      group('Coping and surround', 'The edge of the pool and the paving around it set the whole look of the garden.', 'single', [
        choice('Natural stone coping', 'Sawn natural stone around the pool edge, matched to your paving.', ['Timeless natural look', 'Comfortable underfoot'], { selected: true }),
        choice('Porcelain coping and paving', 'Matching porcelain coping and paving: stain-resistant and easy to clean.', ['Low maintenance', 'Modern, consistent finish'], { recommended: true })
      ]),
      group('Extras', 'Add the finishing touches. Pick as many as you like.', 'multi', [
        choice('Counter-current swim jet', 'Swim against a current without turning, in a pool of any length.', ['Endless swimming', 'Great for fitness']),
        choice('Robotic pool cleaner', 'A robot that cleans the floor and walls on its own.', ['Less time cleaning', 'Cleaner water']),
        choice('Pool alarm', 'An alarm that sounds if someone or something enters the water.', ['Peace of mind with children']),
        choice('Massage jets', 'Air or water jets built into a seat or step.', ['Relax and unwind'])
      ]),
      group('Included in your build', 'Everything below is part of the build. There is nothing extra to pay for these.', 'locked', [
        choice('Design, drawings and engineering', 'Detailed drawings of your pool, plant room and services.', [], { selected: true }),
        choice('Excavation and spoil removal', 'Digging out the pool and taking the spoil away, up to the allowance shown in the terms.', [], { selected: true }),
        choice('Plant room equipment and pipework', 'Pump, filtration, valves and all the pipework between the pool and the plant room.', [], { selected: true }),
        choice('Commissioning and handover', 'We fill, balance and start up the pool, then show you how everything works.', [], { selected: true })
      ])
    ];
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
  var cache = null;
  function list(){ if (!cache) cache = [poolBuild()]; return JSON.parse(JSON.stringify(cache)); }
  global.PoolShedQuoteStarters = Object.freeze({ list: list, isStarter: function(t){ return !!(t && t.builtIn); } });
})(typeof globalThis !== 'undefined' ? globalThis : window);
