// The names of a leaderboard: swearing goes in all thirteen languages, however it is written, and what
// only looks like it stays.

import { describe, expect, it } from 'vitest';
import { NAMES, UNNAMED } from '../../app/meta/arena/nameList';
import { LANGS } from '../../shared/i18n';
import { BAD_WORDS } from './badWords';
import { NameFilter } from './NameFilter';

const filter = new NameFilter();
const caught = (names: string[]) => names.filter((n) => filter.bad(n));

describe('a name off the board', () => {
  it('may not say any word of the list, in any language the game has', () => {
    expect(Object.keys(BAD_WORDS).sort()).toEqual([...LANGS].sort());
    for (const [lang, list] of Object.entries(BAD_WORDS)) {
      const words = list.split(/\s+/).map((w) => w.replace(/[~*]/g, ''));
      expect(words.length, lang).toBeGreaterThan(20);
      for (const w of words) for (const name of [w, w.toUpperCase(), `${w}99`, `xX_${w}_Xx`]) {
        // Turkish capitals lose the dot that tells two letters apart
        if (name === w.toUpperCase() && w.includes('ı')) continue;
        expect(filter.bad(name), `${lang}: ${name}`).toBe(true);
      }
    }
  });

  it('is read however it is written', () => {
    const bad = [
      'FuCk', 'f.u.c.k', 'f u c k', 'fu_ck', 'fuuuuck', 'fück', 'ｆｕｃｋ', '𝓯𝓾𝓬𝓴', 'f\u200buck', 'IFuckYou', 'motherfucker', 'sh1t', '$hit', 'S H I T', 'BigShit',
      'a$$', 'A.S.S', 'b1tch', 'n1gg3r', 'c0ck', 'fuсk', 'Сука', 'cyкa', 'cyka', 'х у й', 'похуй', 'П1ЗДЕЦ', 'пи3да', 'ХУЙЛО', 'ебaть', 'kurwa_mac', 'KURWAAA', 'Scheiße', 'SCHEISSE',
      'HurenSohn', 'hijo de puta', 'Filho da Puta', 'enculé', 'Vaffanculo!', 'porco dio', 'siktir_git', 'Orospu', 'ANJING', 'k0nt0l', 'チンコ', 'ﾁﾝｺ', 'クソ', '死 ね', '씨1발', 'ㅅㅂ',
      'ㅅ.ㅂ', '傻.逼', '大傻逼', '操你妈', 'Adolf_Hitler',
    ];
    expect(bad.filter((n) => !filter.bad(n))).toEqual([]);
    for (const n of bad) expect(filter.clean(n)).toBe('');
  });

  it('keeps names, towns and words that only have one inside', () => {
    expect(caught([
      'Cassandra', 'Assassin', 'Class_A', 'Bassist', 'Scunthorpe', 'Peacock', 'Hancock', 'Dickens', 'Dickson', 'Essex', 'Sussex', 'Therapist', 'Grape', 'Analyst', 'Canal', 'Titan', 'Titus',
      'Cumberland', 'Document', 'Shitake', 'Shiitake', 'Yoshito', 'Toshitaka', 'Rashit', 'Matsushita', 'Fukuda', 'Fukuoka', 'Nazim', 'Nazir', 'Ashkenazi', 'Niger', 'Nigeria', 'Snigger', 'Pornchai',
      'Siriporn', 'Rabbit_Chaser', 'rabbitchaser', 'Orbit Chief', 'Glass Hole', 'Duc Un Tran', 'Ben Culver', 'Stephen_Cullen', 'Hercules', 'Shukur Wali', 'Ana L', 'Pussycat', 'Audi A55', 'T175', '455', '$$$', '@55', '1488',
      'Amina', 'AMINA', 'Amina Kodjo', 'Işık', 'pic', 'Got', 'Gotham', 'Sikorski', 'Pedal', 'Marica', 'Suki', 'Computador', 'Reputation', 'Diputado', 'Disputa', 'Montenegro', 'Puttanesca', 'Cazzola', 'Fickel',
      'Traffic', 'Trafficker', 'Uhren', 'Butternut', 'Mandarin', 'Marschall', 'Bite', 'Violet', 'Bordeaux', 'Connor', 'Bob', 'Slutsk', 'Sukarno', 'Tolstoy',
      'Хлеба', 'Лебедь', 'Небо', 'Ребёнок', 'Требование', 'Корабля', 'Рубля', 'Команда', 'Мандарин', 'Педикюр', 'Барсука', 'Тома', 'Сок', 'Рус', 'Херсон', 'Аньхуй', 'Оскорблять',
      'やくそく', 'パチンコ', 'らしね', 'まんが', 'いっぱい', 'さくら', '시발역', '다시발견', '건강간식', '보지마', '자지마', '새끼고양이', '미니미', '曹操', '操作', '尼玛次仁', '我妈的号', '林阴道', '做爱心', '玩家', '',
    ])).toEqual([]);
  });

  it('keeps every name the game gives its own rivals', () => {
    expect(caught([...NAMES, ...UNNAMED.map((u) => `${u.word}${u.hex ? 'a55a55' : '91488'}`)])).toEqual([]);
  });

  it('is read fast enough for a board to open at once', () => {
    const t = performance.now(), fresh = new NameFilter();
    for (let i = 0; i < 300; i++) fresh.bad(`Quite an Ordinary Name ${i}`);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});
