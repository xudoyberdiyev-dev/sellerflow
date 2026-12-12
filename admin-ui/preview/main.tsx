import { installMock } from './mock'
import { setToken } from '../src/api'
installMock()
setToken('preview')
await import('../src/main')
