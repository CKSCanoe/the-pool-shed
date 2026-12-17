/* Pool Shed v1.167.0 — Built-in starter templates for Quote Studio.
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

  function poolBuild(){
    n = 0; ns = 'STARTER';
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

  // v1.167 "Bag liner replacement": a visual brochure for a new made-to-measure liner. The customer picks the liner style,
  // then the floor, walls and tile band from real swatches, and sees them together on a drawing of their pool corner
  // (section.liner tells the proposal which part each group is). Swatches and the installed liner photo are from the
  // Certikin bag liner brochure (the liners Pool Bros fits); the garden photos are free to use under the Unsplash licence.
  var LIB = '/assets/quote-library/bag-liner/';
  function swatch(file, title, kind, note, extra){
    return choice(title, note || '', [], Object.assign({ image: LIB + file + '.jpg', liner: kind, badge: kind === 'plain' ? 'Plain colour' : kind === 'pattern' ? 'Pattern' : kind === 'contemporary' ? 'Contemporary' : kind === 'band' ? 'Tile band' : '' }, extra || {}));
  }
  var PLAINS = [['plain-white', 'White'], ['plain-adriatic-blue', 'Adriatic Blue'], ['plain-ice-blue', 'Ice Blue'], ['plain-sand', 'Sand'], ['plain-aqua', 'Aqua'], ['plain-pale-grey', 'Pale Grey'], ['plain-dark-grey', 'Dark Grey']];
  var PATTERNS = [['pt-black-slate', 'Black Slate'], ['pt-granit-grey', 'Granit Grey'], ['pt-granit-green', 'Granit Green'], ['pt-mosaic', 'Mosaic'], ['pt-crystal-mosaic', 'Crystal Mosaic'], ['pt-gemstone-light-blue', 'Gemstone Light Blue'], ['pt-persia-blue-mosaic', 'Persia Blue Mosaic'], ['pt-persia-sand-mosaic', 'Persia Sand Mosaic'], ['pt-persia-grey-mosaic', 'Persia Grey Mosaic'], ['pt-ocean-midnight', 'Ocean Midnight'], ['pt-antigua', 'Antigua'], ['pt-sandstone', 'Sandstone'], ['pt-riverstone', 'Riverstone'], ['pt-blue-marble', 'Blue Marble']];
  var CONTEMPORARY = [['ct-silver-horizon', 'Silver Horizon'], ['ct-rayleigh', 'Rayleigh'], ['ct-sierra-midnight', 'Sierra Midnight'], ['ct-blue-slate-aquashimmer', 'Blue Slate Aquashimmer']];
  var BANDS = [['tb-mosaic', 'Mosaic'], ['tb-crystal-mosaic', 'Crystal Mosaic'], ['tb-persia-blue-mosaic', 'Persia Blue Mosaic'], ['tb-persia-grey', 'Persia Grey'], ['tb-persia-sand-mosaic', 'Persia Sand Mosaic'], ['tb-oxford-grey', 'Oxford Grey'], ['tb-oxford-sand', 'Oxford Sand']];
  function swatchGroup(title, intro, part, options){
    return group(title, intro, 'single', options, { eyebrow: 'Design your liner', layout: 'swatches', liner: part, priceMode: 'included', questions: false, columns: 4, style: { columns: 4, width: 'wide', radius: 12, spacing: 12, align: 'left' } });
  }

  function bagLiner(){
    n = 0; ns = 'BAGLINER';
    var sections = [
      group('Preparing your pool', 'Before the new liner goes in we make sure the pool is sound, so it lasts as long as it should.', 'locked', [
        choice('Leak test, liner removal and shell inspection', 'We pressure test all accessible pipework and find any leak, drain the pool safely, take out and dispose of the old liner with its fittings and fixings, then inspect the exposed shell for movement, damage or anything that may have caused the old liner to fail. Any repairs are agreed with you before we go on.', ['Leak detection and pressure testing', 'Old liner removed and taken away', 'Pool shell inspected'], { selected: true, image: LIB + 'life-family-garden-pool.jpg' })
      ], { eyebrow: 'Included as standard', priceMode: 'full', columns: 1, style: { columns: 1, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      group('Your liner style', 'Every style is a 0.75 mm (30 thou) Certikin bag liner, made to measure for your pool. The style sets how the floor, walls and waterline look; you choose the colours below.', 'single', [
        choice('Plain', 'One plain colour across the floor and walls. Clean, calm and timeless.', ['One colour throughout', 'The simplest, cleanest look'], { image: LIB + 'plain-adriatic-blue.jpg', liner: 'plain' }),
        choice('Plain with tile band', 'A plain floor and walls with a printed tile band at the waterline, which frames the water and hides the waterline mark.', ['Tile band frames the water', 'Hides the waterline mark'], { image: LIB + 'tb-crystal-mosaic.jpg', liner: 'plain-band', selected: true, recommended: true, badge: 'Most chosen' }),
        choice('Patterned floor, plain walls and tile band', 'A patterned floor with plain walls and a tile band: depth and movement underfoot with calm walls.', ['Patterned floor', 'Plain walls with a tile band'], { image: LIB + 'pt-persia-blue-mosaic.jpg', liner: 'mixed' }),
        choice('Traditional fully patterned', 'A mosaic or stone pattern over the floor and walls for the look of a fully tiled pool, with a tile band if you would like one.', ['Pattern on floor and walls', 'The look of a tiled pool'], { image: LIB + 'pt-mosaic.jpg', liner: 'pattern' }),
        choice('Contemporary fully patterned', 'Certikin\'s contemporary designs: a bold pre-printed border over a co-ordinated wall, with a matching floor.', ['Designer border and wall', 'Exclusive Certikin designs'], { image: LIB + 'ct-rayleigh.jpg', liner: 'contemporary' })
      ], { eyebrow: 'Your liner', liner: 'style', layout: 'cards', columns: 3, style: { columns: 3, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      swatchGroup('Floor', 'Choose the floor. Plain colours suit Plain and tile band styles; patterns suit the patterned styles.', 'floor',
        PLAINS.map(function(x, i){ return swatch(x[0], x[1], 'plain', '', i === 1 ? { selected: true } : {}); }).concat(PATTERNS.map(function(x){ return swatch(x[0], x[1], 'pattern'); }))),
      swatchGroup('Walls', 'Choose the walls. Most pools match the floor; a contemporary design brings its own border and wall.', 'wall',
        [choice('Same as the floor', 'The walls match the floor you have chosen.', [], { liner: 'match', selected: true, badge: 'Matches the floor' })]
          .concat(PLAINS.map(function(x){ return swatch(x[0], x[1], 'plain'); }), PATTERNS.map(function(x){ return swatch(x[0], x[1], 'pattern'); }), CONTEMPORARY.map(function(x){ return swatch(x[0], x[1], 'contemporary'); }))),
      swatchGroup('Tile band', 'The band of printed tiles that runs round the pool at the waterline. Band widths vary a little from design to design.', 'band',
        [choice('No tile band', 'The walls run up to the coping in one finish.', [], { liner: 'none', badge: 'None' })]
          .concat(BANDS.map(function(x, i){ return swatch(x[0], x[1], 'band', '', i === 1 ? { selected: true } : {}); }))),
      group('Installation', 'Fitted by the Pool Bros team, with everything the liner needs to sit right and stay right.', 'locked', [
        choice('Supply and fit your new liner', 'Delivery of your made-to-measure liner, then fitting with a new deluxe underlay, Linerlock where needed, tape and adhesive. We vacuum the liner into place, fit the faceplates and seals, and fill the pool.', ['Deluxe underlay for a softer, smoother finish', 'Linerlock, tape and adhesive included', 'Faceplates and seals refitted', 'Pool filled and checked'], { selected: true, image: LIB + 'life-pool-ladder-lawn.jpg' })
      ], { eyebrow: 'Included as standard', priceMode: 'full', columns: 1, style: { columns: 1, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      group('Finishing touches', 'Optional extras that make the most of a new liner. Add any that suit you.', 'multi', [
        choice('Solar cover', 'A made-to-measure solar cover to keep heat in, cut evaporation and keep the new liner clean between swims.', ['Keeps heat in', 'Protects the new liner']),
        choice('Water balancing and start-up', 'We balance the water after the fill and leave the pool ready to swim, with the right levels for a new liner.', ['Balanced water from day one', 'Protects your liner warranty']),
        choice('Non-slip step finish', 'A non-slip finish on the steps where your pool has them.', ['Safer underfoot'])
      ], { eyebrow: 'Add to your pool' })
    ];
    var pages = [
      page('welcome', 'Cover', {}),
      page('letter', 'Intro letter', { label: 'A note from us', heading: 'Thank you for asking us to reline your pool', body: 'A new liner is the quickest way to make a pool feel brand new.\n\nThis proposal sets out how we will prepare your pool, the liner we would fit and exactly what it costs. Choose your style and colours below and you will see them together on your pool. If you would like to see the real thing, we are happy to bring free samples.', name: '', role: '' }),
      page('gallery', 'Inspiration', { label: 'Inspiration', heading: 'A new liner changes everything', intro: 'Plain and calm, or patterned and bold: the liner sets the whole look of your pool and garden.', images: [LIB + 'life-family-garden-pool.jpg', LIB + 'life-pool-ladder-lawn.jpg', LIB + 'photo-slate-liner-pool.jpg', LIB + 'life-oval-pool-patio.jpg'] }),
      page('text', 'Why a Certikin liner', { label: 'Made to measure', heading: 'A Certikin bag liner, built for your pool', body: 'Your liner is made to measure in Certikin\'s UK factory from premium vinyl by Renolit, Elbtal and Canadian General Tower, and comes with a 10 year pro-rata guarantee on the seams and joins.\n\n• Lacquered surface protects against UV, staining and wear\n• Anti-microbial protection against biological growth and marking\n• Flexible, tough and resistant to tears and punctures\n• Smooth-seam welding for flatter, neater seams\n• Delivered rolled in a reinforced drum, not folded in a box', image: LIB + 'photo-smooth-seam-welding.jpg', side: 'right' }),
      page('options', 'Your liner', {}),
      page('timeline', 'How we reline your pool', { label: 'The work', heading: 'From measuring to swimming', intro: 'Most liner replacements take two to three days on site once the liner arrives. Liners are made to order and usually arrive within a few weeks of measuring.', steps: [
        { title: 'Accept and measure', text: 'Sign online, then we measure your pool precisely and order your liner.' },
        { title: 'Test and drain', text: 'We pressure test the pipework, then drain the pool safely.' },
        { title: 'Remove and inspect', text: 'The old liner comes out and we inspect the shell, agreeing any repairs with you.' },
        { title: 'Underlay and liner', text: 'New deluxe underlay goes down, then the liner is fitted and vacuumed into place.' },
        { title: 'Fittings and fill', text: 'Faceplates and seals go back on and the pool is filled.' },
        { title: 'Ready to swim', text: 'We check everything, balance the water and hand the pool back to you.' }
      ] }),
      page('text', 'Good to know', { label: 'Good to know', heading: 'Getting the best from your new liner', body: 'Bag liners are made in the factory to your pool\'s measurements. They are very accurate, but they cannot match the precision of lining on site: a few millimetres\' difference across a pool can leave small creases. If you want a completely crease-free finish, ask us about on-site lining.\n\nPatterns may not line up exactly at the seams, and darker vinyls can show a fine lighter line along a weld. Both are normal and are not faults.\n\nColours look different once the pool is full: water deepens blues and greens. The drawing in this proposal is a guide; ask us for free samples to see the real vinyl.\n\nWe fit liners when it is 10°C or warmer, so the vinyl stretches correctly.', image: LIB + 'photo-slate-liner-pool.jpg', side: 'left' }),
      page('faqs', 'Questions and answers', { label: 'Questions', heading: 'Questions customers often ask', items: [
        { q: 'How long will my new liner last?', a: 'With balanced water and a cover between swims, a 0.75 mm liner typically lasts 10 to 15 years or more. It carries a 10 year pro-rata guarantee on the seams and joins.' },
        { q: 'How long will the pool be out of use?', a: 'Usually two to three days on site, plus the time to fill. We agree the dates with you once your liner is ordered.' },
        { q: 'Can I see the colours in real life?', a: 'Yes. Certikin samples are free and we are happy to bring them to you.' },
        { q: 'What if the shell needs repairs?', a: 'We inspect it once the old liner is out. If anything needs doing we explain it, price it and agree it with you before we go on.' },
        { q: 'Do you need to measure the pool?', a: 'Yes, we measure precisely before ordering, so the liner is made for your pool.' }
      ] }),
      page('documents', 'Documents', { heading: 'Everything useful, kept with your proposal.', intro: 'The Certikin bag liner brochure and anything else useful for your pool.' }),
      page('terms', 'Terms', { label: 'Terms', heading: 'Our terms in plain words', body: 'Add your terms here: deposit, when the balance is due, what happens if the shell needs repairs, access and working hours, and how changes are agreed.' }),
      page('investment', 'Investment', { heading: 'Your investment, clearly set out', intro: 'Your current choices are reflected below. Prices include VAT and relate to this version of your proposal.' }),
      page('acceptance', 'Accept and sign', {})
    ];
    pages.forEach(function(p, i){ p.order = (i + 1) * 10; });
    return {
      id: 'QTPL-STARTER-BAG-LINER', builtIn: true, name: 'Bag liner replacement', projectType: 'Liner Replacement',
      description: 'A visual brochure for a new made-to-measure liner: preparation, liner style, floor, walls and tile band chosen from real swatches and shown together on the pool, installation, extras and signing. Add your prices, then choose Quote steps, Save as a template to keep them.',
      createdAt: '2026-12-16T00:00:00.000Z', pages: pages, sections: sections,
      presentation: { heroTitle: 'A new liner, made to measure for your pool.', heroIntro: 'Your private proposal from Pool Bros: choose your style and colours, see them on your pool, and know exactly what it costs.', heroImage: LIB + 'life-evening-garden-pool.jpg', heroImagePosition: 'center',
        about: 'Pool Bros relines pools with one team responsible from the first measure to the day you swim again.', theme: { style: 'waterline', gradient: 'pool' } },
      poolLayout: { shape: 'rectangle', length: 10, width: 4, shallowDepth: 1.1, deepDepth: 1.8, shallowLength: 3, slopeLength: 3, customPoints: [], components: [], notes: '' },
      mediaLibrary: []
    };
  }
  var cache = null;
  function list(){ if (!cache) cache = [poolBuild(), bagLiner()]; return JSON.parse(JSON.stringify(cache)); }
  global.PoolShedQuoteStarters = Object.freeze({ list: list, isStarter: function(t){ return !!(t && t.builtIn); } });
})(typeof globalThis !== 'undefined' ? globalThis : window);
