import assert from 'node:assert/strict';
import test from 'node:test';
import {LoadingStateMachine} from '../src/loading/loading-machine.ts';

const wait = (duration: number) => new Promise(resolve => setTimeout(resolve, duration));

test('short requests finish before the overlay becomes visible', async () => {
  const machine = new LoadingStateMachine({delayMs: 30, minVisibleMs: 20});
  const handle = machine.start({mode: 'global'});

  assert.equal(machine.state().phase, 'delaying');
  assert.equal(machine.state().visible, false);
  handle.stop();
  await wait(40);

  assert.equal(machine.state().phase, 'idle');
  assert.equal(machine.state().visible, false);
});

test('a visible request settles for its minimum display duration', async () => {
  const machine = new LoadingStateMachine({delayMs: 0, minVisibleMs: 30});
  const handle = machine.start({mode: 'global'});

  assert.equal(machine.state().phase, 'visible');
  handle.stop();
  assert.equal(machine.state().phase, 'settling');
  await wait(40);

  assert.equal(machine.state().phase, 'idle');
});

test('a scope remains active until every concurrent request finishes', async () => {
  const machine = new LoadingStateMachine({delayMs: 0, minVisibleMs: 0});
  const first = machine.start({mode: 'local', scope: 'patient-list'});
  const second = machine.start({mode: 'local', scope: 'patient-list'});

  assert.equal(machine.state('patient-list').pending, 2);
  first.stop();
  assert.equal(machine.state('patient-list').pending, 1);
  assert.equal(machine.state('patient-list').visible, true);
  second.stop();

  assert.equal(machine.state('patient-list').phase, 'idle');
});

test('track cleans up when the request rejects', async () => {
  const machine = new LoadingStateMachine({delayMs: 0, minVisibleMs: 0});

  await assert.rejects(() => machine.track(
    async () => { throw new Error('request failed'); },
    {mode: 'global'}
  ));

  assert.equal(machine.state().phase, 'idle');
  assert.equal(machine.state().pending, 0);
});
