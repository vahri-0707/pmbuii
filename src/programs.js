export const programs = {
  informatika: {
    name: 'Informatika',
    description: 'Perangkat lunak, data, dan sistem komputasi.',
    overview: 'Program ini mencakup pengembangan perangkat lunak, pengolahan data, dan sistem cerdas.'
  },
  'teknik-industri': {
    name: 'Teknik Industri',
    description: 'Perancangan sistem dan proses industri.',
    overview: 'Program ini mencakup perancangan sistem industri, pengelolaan operasi, dan peningkatan proses produksi.'
  },
  'teknik-elektro': {
    name: 'Teknik Elektro',
    description: 'Elektronika, energi, dan sistem kendali.',
    overview: 'Program ini mencakup elektronika, sistem tenaga listrik, dan perancangan sistem kendali.'
  }
};

export function enrichProgramCards(frame) {
  function visit(node) {
    if (node[1] === 'Program results') {
      const template = node[5]?.find(child => child[1] === 'Card / Program studi');
      if (!template) return;
      node[5] = Object.entries(programs).map(([slug, program]) => {
        if (slug === 'informatika') {
          template[4].program = slug;
          return template;
        }
        const card = structuredClone(template);
        function specialize(layer) {
          layer[0] += ':' + slug;
          if (layer[4].t === programs.informatika.name) layer[4].t = program.name;
          if (layer[4].t === programs.informatika.description) layer[4].t = program.description;
          layer[5]?.forEach(specialize);
        }
        specialize(card);
        card[4].program = slug;
        return card;
      });
      return;
    }
    node[5]?.forEach(visit);
  }
  visit(frame);
  return frame;
}
