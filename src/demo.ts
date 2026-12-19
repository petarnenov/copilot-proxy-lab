import { fixture, simulate } from './spike.ts'

for (const verdict of ['A', 'B', 'reject']) {
  const trace = await simulate('Mark the selected path', [fixture('one'), fixture('two')],
    async () => verdict, undefined, () => false)
  console.log(JSON.stringify(trace, null, 2))
}
