/* Pool Shed v1.168.0 — Built-in starter templates for Quote Studio.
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

  // The bag liner package (preparation, style, floor, walls, tile band, installation), shared by the bag liner starter and
  // the bag-or-site starter. extra is merged into every group (v1.168: { when: 'type-bag' } shows them only for a bag liner).
  function bagGroups(extra){
    return [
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
      ], { eyebrow: 'Included as standard', priceMode: 'full', columns: 1, style: { columns: 1, width: 'standard', radius: 14, spacing: 18, align: 'left' } })
    ].map(function(g){ return Object.assign(g, extra || {}); });
  }

  function bagLiner(){
    n = 0; ns = 'BAGLINER';
    var sections = bagGroups().concat([
      group('Finishing touches', 'Optional extras that make the most of a new liner. Add any that suit you.', 'multi', [
        choice('Solar cover', 'A made-to-measure solar cover to keep heat in, cut evaporation and keep the new liner clean between swims.', ['Keeps heat in', 'Protects the new liner']),
        choice('Water balancing and start-up', 'We balance the water after the fill and leave the pool ready to swim, with the right levels for a new liner.', ['Balanced water from day one', 'Protects your liner warranty']),
        choice('Non-slip step finish', 'A non-slip finish on the steps where your pool has them.', ['Safer underfoot'])
      ], { eyebrow: 'Add to your pool' })
    ]);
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
  // v1.168 "Site lining": reinforced membrane (1.5 to 2 mm) laid and heat-welded in the pool, fitting included in the price.
  // The customer picks a membrane range, then the floor, walls, an optional waterline border and the steps from the real
  // swatches in Certikin's Infinite On-Site Lining brochure; designs from other ranges are tucked away until asked for.
  // Each swatch's liner key is its range ('range:aquasense'), so the proposal can point out a design from another range.
  var SITE = '/assets/quote-library/site-liner/';
  var WIDE1 = { columns: 1, style: { columns: 1, width: 'standard', radius: 14, spacing: 18, align: 'left' } };
  // [range key, swatch badge, anti-slip (DIN 51097 Cat C), designs as [file, name]]
  var SITE_RANGES = [
    ['plain', 'Plain 2000', false, [['plain2000-white', 'White'], ['plain2000-sand', 'Sand'], ['plain2000-light-blue', 'Light Blue'], ['plain2000-adriatic-blue', 'Adriatic Blue'], ['plain2000-caribbean-green', 'Caribbean Green'], ['plain2000-light-grey', 'Light Grey'], ['plain2000-dark-grey', 'Dark Grey'], ['plain2000-black', 'Black']]],
    ['pattern', 'Pattern 3000', false, [['pattern-persia-blue', 'Persia Blue'], ['pattern-persia-sand', 'Persia Sand'], ['pattern-bysance-blue', 'Bysance Blue'], ['pattern-blue-marble', 'Blue Marble'], ['pattern-carrara', 'Carrara'], ['pattern-platinum', 'Platinum']]],
    ['aquadecor', 'Aquadecor', false, [['aquadecor-cyrus-blue', 'Cyrus Blue'], ['aquadecor-cyrus-santorini', 'Cyrus Santorini'], ['aquadecor-cyrus-sand', 'Cyrus Sand'], ['aquadecor-skyline-pearl', 'Skyline Pearl'], ['aquadecor-plaza', 'Plaza'], ['aquadecor-jellistone-blue-pearl', 'Jellistone Blue Pearl'], ['aquadecor-jellistone-green-pearl', 'Jellistone Green Pearl'], ['aquadecor-oceanstone', 'Oceanstone'], ['aquadecor-sparkle', 'Sparkle'], ['aquadecor-butterfly-pearl', 'Butterfly Pearl']]],
    ['relief', 'Relief anti-slip', true, [['relief-white', 'Relief White'], ['relief-sand', 'Relief Sand'], ['relief-light-blue', 'Relief Light Blue'], ['relief-adriatic-blue', 'Relief Adriatic Blue'], ['relief-caribbean-green', 'Relief Caribbean Green'], ['relief-light-grey', 'Relief Light Grey'], ['relief-dark-grey', 'Relief Dark Grey'], ['relief-black', 'Relief Black'], ['tiled-quartz', 'Tiled Quartz'], ['tiled-jade', 'Tiled Jade']]],
    ['aquasense', 'Aquasense', true, [['aquasense-black-slate', 'Black Slate'], ['aquasense-granit-green', 'Granit Green'], ['aquasense-granit-grey', 'Granit Grey'], ['aquasense-granit-blue', 'Granit Blue'], ['aquasense-granit-sand', 'Granit Sand'], ['aquasense-golden-riviera', 'Golden Riviera'], ['aquasense-white-riviera', 'White Riviera'], ['aquasense-calacatta-marble', 'Calacatta Marble'], ['signature-fidji-green', 'Fidji Green'], ['signature-fidji-vintage-grey', 'Fidji Vintage Grey'], ['signature-fidji-brown-sand', 'Fidji Brown Sand'], ['signature-fidji-french-coast', 'Fidji French Coast'], ['signature-golden-basalt', 'Golden Basalt'], ['signature-brown-basalt', 'Brown Basalt'], ['signature-granit-gold', 'Granit Gold'], ['signature-3d-mosaic', '3D Mosaic']]],
    ['touch', 'Renolit 3D', true, [['touch-elegance', 'Touch Elegance'], ['touch-relax', 'Touch Relax'], ['touch-vanity', 'Touch Vanity'], ['touch-authentic', 'Touch Authentic'], ['touch-sublime', 'Touch Sublime'], ['touch-prestige', 'Touch Prestige'], ['touch-origin', 'Touch Origin'], ['vogue-tropical', 'Vogue Tropical'], ['vogue-summer', 'Vogue Summer'], ['vogue-urban', 'Vogue Urban'], ['vogue-vintage', 'Vogue Vintage'], ['alive-chandra', 'Alive Chandra'], ['alive-dhyana', 'Alive Dhyana'], ['alive-prana', 'Alive Prana'], ['ceramics-etna', 'Ceramics Etna'], ['ceramics-atenea', 'Ceramics Atenea']]]
  ];
  var SITE_BORDERS = [['pattern-persia-blue', 'Persia Blue'], ['pattern-persia-sand', 'Persia Sand'], ['pattern-bysance-blue', 'Bysance Blue'], ['aquadecor-cyrus-blue', 'Cyrus Blue'], ['aquadecor-cyrus-santorini', 'Cyrus Santorini'], ['aquadecor-cyrus-sand', 'Cyrus Sand'], ['aquadecor-skyline-pearl', 'Skyline Pearl'], ['aquadecor-plaza', 'Plaza'], ['signature-3d-mosaic', '3D Mosaic']];
  function siteSwatches(pick){
    var out = [];
    SITE_RANGES.forEach(function(r){ r[3].forEach(function(d){
      out.push(choice(d[1], '', [], { image: SITE + d[0] + '.jpg', liner: 'range:' + r[0], badge: r[1], slip: r[2], selected: pick === d[0] }));
    }); });
    return out;
  }
  function siteGroups(extra){
    return [
      group('Preparing your pool', 'A welded membrane is only as good as the surface beneath it, so we take the time to get the shell right.', 'locked', [
        choice('Drain, strip and prepare the shell', 'We drain the pool safely and remove the old liner or finish, taking it all away. Then we prepare the shell for the membrane: high spots ground back, cracks and hollows filled, and the surface left smooth, clean and dry. We pressure test the accessible pipework and agree any repairs with you before we go on.', ['Old liner or finish removed and taken away', 'Shell repaired and smoothed', 'Pipework pressure tested'], { selected: true, image: LIB + 'life-family-garden-pool.jpg' })
      ], Object.assign({ eyebrow: 'Included as standard', priceMode: 'full' }, WIDE1)),
      group('Your membrane', 'Every range is a reinforced Renolit Alkorplan or CGT membrane, 1.5 to 2 mm thick, laid and welded in your pool by our installers. Fitting is included in each price. Choose a range, then your colours below.', 'single', [
        choice('Renolit Plain 2000', 'Solid colours for a crisp, all-over finish, each with a matching anti-slip version for steps and ledges. Plain colours show the shell beneath, so it needs to be smooth.', ['1.5 mm reinforced membrane', '8 colours'], { image: SITE + 'plain2000-adriatic-blue.jpg', liner: 'range:plain' }),
        choice('Renolit Pattern 3000', 'Classic mosaics and marbles. Marbles give a moving-water effect; regular mosaics look best in straight-sided pools.', ['1.5 mm reinforced membrane', '6 designs'], { image: SITE + 'pattern-persia-blue.jpg', liner: 'range:pattern' }),
        choice('CGT Aquadecor', 'Rich glass-mosaic and stone-chip prints, from classic blue tiles to pearlescent finishes.', ['1.5 mm reinforced membrane', '10 designs'], { image: SITE + 'aquadecor-skyline-pearl.jpg', liner: 'range:aquadecor' }),
        choice('Renolit Relief anti-slip', 'A textured finish that is anti-slip all over (DIN 51097 Category C), in eight colours, plus the Tiled designs with the look of large stone tiles.', ['1.8 to 2 mm, anti-slip throughout', '8 colours and 2 tiled designs'], { image: SITE + 'tiled-jade.jpg', liner: 'range:relief' }),
        choice('CGT Aquasense natural stone', 'Embossed granite, slate and marble with a natural feel underfoot, anti-slip throughout. The Signature designs add slate and stone tiles.', ['1.8 mm, anti-slip throughout', '16 designs, made to order'], { image: SITE + 'aquasense-black-slate.jpg', liner: 'range:aquasense', selected: true, recommended: true }),
        choice('Renolit Touch, Vogue, Alive and Ceramics', 'The most luxurious finishes: printed, embossed and engraved to look and feel like natural stone, designer interiors or ceramic mosaic, under the Alkorplan 3000 lacquer.', ['Up to 2 mm, the thickest membranes', '16 designs, most anti-slip'], { image: SITE + 'touch-elegance.jpg', liner: 'range:touch' })
      ], { eyebrow: 'Your membrane', liner: 'style', columns: 3, style: { columns: 3, width: 'standard', radius: 14, spacing: 18, align: 'left' } }),
      swatchGroup('Floor', 'Choose the floor from the range you picked. You can still look at every range below.', 'floor', siteSwatches('aquasense-black-slate')),
      swatchGroup('Walls', 'Most pools match the floor. Contrasting walls work well too, such as a plain colour above a stone floor.', 'wall',
        [choice('Same as the floor', 'The walls match the floor you have chosen.', [], { liner: 'match', selected: true, badge: 'Matches the floor' })].concat(siteSwatches(''))),
      swatchGroup('Waterline border', 'A band of mosaic membrane welded in round the pool at the waterline. It frames the water and hides the waterline mark.', 'band',
        [choice('No border', 'The walls run up to the coping in one finish.', [], { liner: 'none', badge: 'None', selected: true })]
          .concat(SITE_BORDERS.map(function(d){ return choice(d[1], '', [], { image: SITE + d[0] + '.jpg', liner: 'band', badge: 'Mosaic border' }); }))),
      swatchGroup('Steps, seats and ledges', 'Steps and ledges can be finished in a certified anti-slip membrane. A contrasting colour makes each step edge easy to see.', 'steps',
        [choice('Same as the floor', 'The steps match the floor you have chosen.', [], { liner: 'match', selected: true, badge: 'Matches the floor' })]
          .concat(SITE_RANGES[3][3].slice(0, 8).map(function(d){ return choice(d[1], '', [], { image: SITE + d[0] + '.jpg', liner: 'anti-slip', badge: 'Anti-slip', slip: true }); }))),
      group('Supply and installation', 'Everything to finish your pool is included in the price of your membrane.', 'locked', [
        choice('Supplied, welded and finished by our installers', 'A protective geotextile underlay and perimeter fixing profile go in first. Then the membrane is laid, cut to fit and hot-air welded in place, round every step and corner, and each seam is sealed with liquid PVC. New liner fittings, faceplates and gaskets are fitted and the pool is filled and checked.', ['Geotextile underlay and fixing profile', 'Hot-air welded, every seam sealed', 'Liner fittings, faceplates and gaskets', 'Pool filled and checked'], { selected: true, image: SITE + 'photo-site-installer.jpg' })
      ], Object.assign({ eyebrow: 'Included in your price', priceMode: 'included' }, WIDE1))
    ].map(function(g){ return Object.assign(g, extra || {}); });
  }
  function linerExtras(steps){
    return group('Finishing touches', 'Optional extras that make the most of your new finish. Add any that suit you.', 'multi', [
      choice('Solar cover', 'A made-to-measure solar cover to keep heat in, cut evaporation and keep the new finish clean between swims.', ['Keeps heat in', 'Protects the new finish']),
      choice('Water balancing and start-up', 'We balance the water after the fill and leave the pool ready to swim, with the right levels from day one.', ['Balanced water from day one', 'Protects the new finish']),
      choice('New LED pool light', 'The best time to upgrade the lighting is while the pool is empty: we fit a new LED light and its liner fitting at the same time.', ['Fitted while the pool is empty', 'Low running cost'])
    ].concat(steps ? [choice('Non-slip step finish', 'A non-slip finish on the steps where your pool has them.', ['Safer underfoot'])] : []), { eyebrow: 'Add to your pool' });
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
      page('documents', 'Documents', { heading: 'Everything useful, kept with your proposal.', intro: o.documents }),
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
  var SITE_ABOUT = { label: 'Welded in place', heading: 'What site lining is, and why it lasts', body: 'Site lining uses reinforced PVC membrane 1.5 to 2 mm thick, two to three times the thickness of a standard 0.75 mm bag liner. It is laid in your pool in widths, cut to fit and hot-air welded together on site, and every seam is sealed with liquid PVC.\n\n• A tailored, crease-free finish that follows every step, seat and corner\n• Suits almost any pool: concrete, render, steel, aluminium, timber or fibreglass\n• Lacquered surface for strong resistance to staining, fading and wear; UV stabilised and anti-microbial\n• Anti-slip ranges certified to DIN 51097 Category C for steps, seats and ledges\n• KSW and CE certified membranes from Renolit Alkorplan and CGT, made for home and commercial pools', image: SITE + 'photo-site-weld-closeup.jpg', side: 'right' };
  var SITE_FAQS = [
    { q: 'How is site lining different from a bag liner?', a: 'A bag liner is 0.75 mm vinyl made in a factory to your measurements and fitted in one piece. Site lining is 1.5 to 2 mm reinforced membrane laid and welded in your pool, so it fits every step and corner exactly, without creases, and is far tougher.' },
    { q: 'How long will it last?', a: 'Reinforced membrane is built for the long term. With balanced water and good care it typically lasts well beyond a standard liner, often 15 years or more.' },
    { q: 'Can it go over my steps and seats?', a: 'Yes. The membrane is welded round steps, seats and ledges, and these can be finished in a certified anti-slip membrane.' },
    { q: 'How long will the pool be out of use?', a: 'Usually three to five days on site, depending on the size and shape of the pool, plus the time to fill.' },
    { q: 'Can I see the colours in real life?', a: 'Yes. We are happy to bring samples so you can see and feel the real membrane.' },
    { q: 'What if the shell needs repairs?', a: 'We inspect it once the old finish is out. If anything needs doing we explain it, price it and agree it with you before we go on.' }
  ];

  function siteLiner(){
    n = 0; ns = 'SITELINER';
    var sections = siteGroups().concat([linerExtras(false)]);
    var pages = linerPages({
      letter: 'Site lining is the premium way to finish a pool. Instead of a liner made in a factory, a thick reinforced membrane is laid in your pool and heat-welded in place by our installers, so it follows every wall, step and corner exactly, with no creases.\n\nThis proposal sets out how we will prepare your pool, the membrane we would fit and exactly what it costs, with fitting included. Choose your range and colours below and you will see them together on your pool. We are happy to bring samples so you can see and feel the real membrane.',
      galleryHeading: 'Crafted in your pool', galleryIntro: 'Every site-lined pool is finished by hand, in place, round every step and corner.',
      gallery: [SITE + 'photo-site-welding-steps.jpg', SITE + 'photo-site-installer.jpg', LIB + 'life-evening-garden-pool.jpg', SITE + 'photo-site-weld-closeup.jpg'],
      aboutTitle: 'What site lining is', about: SITE_ABOUT,
      timelineHeading: 'From survey to swimming', timelineIntro: 'Site lining usually takes three to five days on site, depending on the size and shape of the pool and its steps. Stock membranes arrive quickly; made-to-order designs can take a few weeks.',
      steps: [
        { title: 'Accept and survey', text: 'Sign online, then we survey the pool and order your membrane.' },
        { title: 'Drain and strip', text: 'We drain the pool safely and remove the old liner or finish.' },
        { title: 'Prepare the shell', text: 'High spots ground back, cracks and hollows filled, and any repairs agreed with you.' },
        { title: 'Underlay and profile', text: 'Geotextile underlay goes down and the fixing profile goes round the top.' },
        { title: 'Lay and weld', text: 'The membrane is laid, cut to fit and hot-air welded, round every step and corner.' },
        { title: 'Seal, fit and fill', text: 'Seams are sealed with liquid PVC, the fittings go back on and the pool is filled.' },
        { title: 'Ready to swim', text: 'We check everything, balance the water and hand the pool back to you.' }
      ],
      goodToKnow: { label: 'Good to know', heading: 'Getting the best from your new membrane', body: 'A plain colour shows everything beneath it, so the shell must be smooth. Patterns and stone effects are more forgiving.\n\nRegular mosaics look striking but suit straight-sided pools best. On curved or awkward shapes, marbles, stone and random patterns flow better.\n\nWelded seams show as fine lines, sealed with colour-matched or clear liquid PVC. They are part of a site-lined finish, not a fault.\n\nColours look deeper under water. The drawing in this proposal is a guide; ask us for samples of the real membrane.\n\nSome designs are made to order, which can add to the lead time. We confirm dates when you accept.', image: LIB + 'life-evening-garden-pool.jpg', side: 'left' },
      faqs: SITE_FAQS, documents: 'The Certikin on-site lining brochure and anything else useful for your pool.'
    });
    return linerStarter('QTPL-STARTER-SITE-LINER', 'Site lining', 'A visual brochure for a pool lined on site: preparation, membrane range, then floor, walls, waterline border and anti-slip steps chosen from real swatches and shown together on the pool, with fitting included. Add your prices, then choose Quote steps, Save as a template to keep them.', pages, sections,
      ['A seamless finish, welded in place in your pool.', 'Your private proposal from Pool Bros: choose your membrane and colours, see them on your pool, and know exactly what it costs.', SITE + 'photo-site-welding-steps.jpg']);
  }

  // v1.168 "Bag liner or site lining": both packages in one proposal. The customer chooses which (the group marked
  // liner 'type'), and each package's groups carry when: 'type-bag' or 'type-site', so only the chosen one is shown,
  // priced and accepted. Finishing touches are shared.
  function linerChoice(){
    n = 0; ns = 'LINERCHOICE';
    var type = group('Bag liner or site lining?', 'Two ways to reline your pool. Choose one to see its package, colours and price; you can switch as often as you like before you sign.', 'single', [
      choice('Bag liner', 'A 0.75 mm Certikin liner, made to measure in the factory and fitted over a new underlay. The most economical way to make your pool look new.', ['0.75 mm vinyl, made to measure', '10 year pro-rata guarantee on the seams', 'Two to three days on site'], { image: LIB + 'photo-slate-liner-pool.jpg', liner: 'type-bag', selected: true }),
      choice('Site lining', '1.5 to 2 mm reinforced membrane laid and heat-welded in your pool: crease-free, fitted round every step, with anti-slip finishes. The premium, longest-lasting finish.', ['Two to three times thicker', 'Crease-free, follows every step', 'Three to five days on site'], { image: SITE + 'photo-site-welding-steps.jpg', liner: 'type-site', badge: 'Premium finish' })
    ], { eyebrow: 'Your choice', liner: 'type', priceMode: 'included', questions: true, columns: 2, style: { columns: 2, width: 'standard', radius: 14, spacing: 18, align: 'left' } });
    var sections = [type].concat(bagGroups({ when: 'type-bag' }), siteGroups({ when: 'type-site' }), [linerExtras(false)]);
    var pages = linerPages({
      letter: 'There are two ways to reline your pool, and this proposal sets out both so you can choose. A bag liner is made in a factory to your pool\'s measurements and is the most economical. Site lining is a much thicker membrane welded in place in your pool: a tailored, crease-free finish that lasts longer.\n\nChoose one below and the proposal shows that package, its colours and its price. You can switch between them as often as you like before you sign, and we are happy to bring samples of both.',
      galleryHeading: 'A new finish changes everything', galleryIntro: 'Plain and calm, or patterned and bold: the finish sets the whole look of your pool and garden.',
      gallery: [LIB + 'life-family-garden-pool.jpg', SITE + 'photo-site-welding-steps.jpg', LIB + 'life-pool-ladder-lawn.jpg', SITE + 'photo-site-weld-closeup.jpg'],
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
      goodToKnow: { label: 'Good to know', heading: 'Getting the best from your new finish', body: 'Bag liners are made in the factory to your pool\'s measurements. They are very accurate, but a few millimetres\' difference across a pool can leave small creases. Site lining is fitted in place, so it is crease-free.\n\nPatterns may not line up exactly at seams, and welded seams on site lining show as fine sealed lines. Both are normal and are not faults.\n\nColours look deeper under water. The drawing in this proposal is a guide; ask us for samples of the real vinyl.\n\nWe fit bag liners when it is 10°C or warmer, so the vinyl stretches correctly.', image: LIB + 'photo-slate-liner-pool.jpg', side: 'left' },
      faqs: [
        SITE_FAQS[0],
        { q: 'Which lasts longer?', a: 'Site lining. A 0.75 mm bag liner typically lasts 10 to 15 years with good care; reinforced membrane is two to three times thicker and often lasts 15 years or more.' },
        { q: 'How long will the pool be out of use?', a: 'Two to three days on site for a bag liner, three to five for site lining, plus the time to fill.' },
        { q: 'Can I see the colours in real life?', a: 'Yes. We are happy to bring samples of both so you can see and feel the real thing.' },
        SITE_FAQS[5]
      ],
      documents: 'The Certikin bag liner and on-site lining brochures, and anything else useful for your pool.'
    });
    return linerStarter('QTPL-STARTER-LINER-CHOICE', 'Bag liner or site lining', 'Both ways to reline in one visual brochure: the customer chooses a bag liner or site lining and sees only that package, its swatches, drawing and price, and can switch before signing. Add your prices for both, then choose Quote steps, Save as a template to keep them.', pages, sections,
      ['Your pool, relined: bag liner or site lining.', 'Your private proposal from Pool Bros: compare both ways to reline your pool, choose your colours, see them on your pool, and know exactly what each costs.', LIB + 'life-evening-garden-pool.jpg']);
  }

  var cache = null;
  function list(){ if (!cache) cache = [poolBuild(), bagLiner(), siteLiner(), linerChoice()]; return JSON.parse(JSON.stringify(cache)); }
  global.PoolShedQuoteStarters = Object.freeze({ list: list, isStarter: function(t){ return !!(t && t.builtIn); } });
})(typeof globalThis !== 'undefined' ? globalThis : window);
