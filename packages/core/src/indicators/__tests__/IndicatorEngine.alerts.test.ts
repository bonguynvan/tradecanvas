import { describe, expect, it } from 'vitest';
import type { IndicatorAlert, IndicatorConfig, IndicatorDescriptor, IndicatorOutput, IndicatorPlugin, IndicatorPluginHost } from '@tradecanvas/commons';
import { IndicatorEngine } from '../IndicatorEngine.js';
import { bars } from './fixtures.js';

const DATA = bars([1, 2, 3, 4]);
const ALERT: IndicatorAlert = { time: DATA[3].time, message: 'Close over 3', title: 'High' };

/** An indicator that sends alerts of its own: it keeps the chart it is on and the configs it was asked. */
class Teller implements IndicatorPlugin {
  readonly descriptor: IndicatorDescriptor = { id: 'teller', name: 'Teller', placement: 'overlay', defaultConfig: {}, plots: [{ key: 'v', title: 'V', color: 0 }] };
  host: IndicatorPluginHost | null = null;
  configs: IndicatorConfig[] = [];

  calculate(data: typeof DATA, config: IndicatorConfig): IndicatorOutput {
    this.configs.push(config);
    return { values: new Map(), series: data.map((bar) => ({ v: bar.close })) };
  }

  render(): void {}

  connect(host: IndicatorPluginHost): void {
    this.host = host;
  }
}

function engineWith(plugin: Teller) {
  const engine = new IndicatorEngine();
  const told: { instanceId: string; alerts: readonly IndicatorAlert[] }[] = [];
  engine.onAlert((instanceId, alerts) => told.push({ instanceId, alerts }));
  engine.register(plugin);
  const instanceId = engine.addIndicator('teller', {}, DATA);
  return { engine, told, instanceId };
}

describe('alerts an indicator sends itself', () => {
  it('reach the chart with the instance they are of', () => {
    const plugin = new Teller();
    const { told, instanceId } = engineWith(plugin);

    plugin.host!.alert!(plugin.configs[0], [ALERT]);

    expect(told).toEqual([{ instanceId, alerts: [ALERT] }]);
  });

  it('are passed over for a config the chart holds no instance with', () => {
    const plugin = new Teller();
    const { told, engine, instanceId } = engineWith(plugin);
    const config = plugin.configs[0];

    plugin.host!.alert!({ ...config }, [ALERT]);
    engine.removeIndicator(instanceId);
    plugin.host!.alert!(config, [ALERT]);

    expect(told).toEqual([]);
  });

  it('are passed over when there are none, or nobody takes them', () => {
    const plugin = new Teller();
    const { told, engine } = engineWith(plugin);

    plugin.host!.alert!(plugin.configs[0], []);
    engine.onAlert(null);
    plugin.host!.alert!(plugin.configs[0], [ALERT]);

    expect(told).toEqual([]);
  });
});
