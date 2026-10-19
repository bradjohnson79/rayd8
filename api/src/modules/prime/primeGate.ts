import type { FastifyReply } from 'fastify'
import { env } from '../../env.js'
import { isPrimeEnabled } from './core/access.js'

export function primeIsOpen() {
  return isPrimeEnabled(env)
}

export function rejectPrimeDisabled(reply: FastifyReply) {
  return reply.code(404).send({ error: 'Prime is not enabled.' })
}
