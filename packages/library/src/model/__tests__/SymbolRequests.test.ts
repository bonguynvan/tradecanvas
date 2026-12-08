import { describe, it, expect } from 'vitest';
import { SymbolRequests, type SymbolReaders } from '../SymbolRequests.js';

/** An indicator and the symbols the engine says it reads. */
type Ind = { instanceId: string; reads: string[] };

function setup(initial: Ind[] = []) {
  let list = initial;
  const held = new Set<string>();
  const readers = {
    getActiveIndicators: () => list,
    getSymbolsRead: (id: string) => list.find((i) => i.instanceId === id)?.reads ?? [],
  } as unknown as SymbolReaders;
  const requests = new SymbolRequests(readers, held);
  return { requests, held, set: (next: Ind[]) => (list = next) };
}

const compare = (instanceId: string, ...reads: string[]): Ind => ({ instanceId, reads });

describe('SymbolRequests', () => {
  it('lists the symbols the indicators read, once each', () => {
    const { requests } = setup([compare('a', 'ETH'), compare('b', 'ETH', 'SOL'), compare('c')]);
    expect(requests.required()).toEqual(['ETH', 'SOL']);
  });

  it('asks once for each symbol the chart has not got', () => {
    const { requests } = setup([compare('a', 'ETH', 'SOL'), compare('b', 'ETH')]);
    expect(requests.toAsk('a')).toEqual(['ETH', 'SOL']);
    expect(requests.toAsk('a')).toEqual([]);
    expect(requests.toAsk('b')).toEqual([]);
  });

  it('does not ask for one it holds', () => {
    const { requests, held } = setup([compare('a', 'ETH', 'SOL')]);
    held.add('ETH');
    expect(requests.toAsk('a')).toEqual(['SOL']);
  });

  it('asks again once the bars came, or once no indicator read it', () => {
    const { requests, set } = setup([compare('a', 'ETH')]);
    requests.toAsk('a');
    requests.given(' ETH ');
    expect(requests.toAsk('a')).toEqual(['ETH']);
    set([]);
    requests.forgetUnread();
    set([compare('a', 'ETH')]);
    expect(requests.toAsk('a')).toEqual(['ETH']);
  });

  it('lists the indicators reading a symbol', () => {
    const { requests } = setup([compare('a', 'ETH'), compare('b', 'SOL'), compare('c', 'SOL', 'ETH')]);
    expect(requests.readersOf(' ETH')).toEqual(['a', 'c']);
  });

  it('asks nothing for an unknown indicator', () => {
    expect(setup().requests.toAsk('nope')).toEqual([]);
  });
});
