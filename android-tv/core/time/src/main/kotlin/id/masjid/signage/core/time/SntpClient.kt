package id.masjid.signage.core.time

import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class SntpResult(
    val host: String,
    val networkEpochMs: Long,
)

/**
 * Klien UDP SNTP v4 ringan (RFC 4330) tanpa Google Play Services untuk kalibrasi jam lokal TV.
 */
class SntpClient(
    private val hosts: List<String> = DEFAULT_HOSTS,
    private val timeoutMs: Int = 3_000,
) {
    suspend fun syncEpochMs(timeProvider: MonotonicTimeProvider = AndroidMonotonicTimeProvider): SntpResult? =
        withContext(Dispatchers.IO) {
            for (host in hosts) {
                val epoch = runCatching { queryHost(host, timeProvider) }.getOrNull()
                if (epoch != null && epoch in TrustedClock.MIN_VALID_EPOCH_MS..TrustedClock.MAX_VALID_EPOCH_MS) {
                    return@withContext SntpResult(host = host, networkEpochMs = epoch)
                }
            }
            null
        }

    private fun queryHost(host: String, timeProvider: MonotonicTimeProvider): Long {
        val address = InetAddress.getByName(host)
        val buffer = ByteArray(NTP_PACKET_SIZE)
        buffer[0] = ((0 shl 6) or (3 shl 3) or 3).toByte() // LI=0, VN=3, Mode=3 (Client)

        DatagramSocket().use { socket ->
            socket.soTimeout = timeoutMs
            val requestTimeMs = timeProvider.systemCurrentTimeMs()
            val requestTicks = timeProvider.elapsedRealtimeMs()
            writeTimeStamp(buffer, TRANSMIT_TIME_OFFSET, requestTimeMs)

            val request = DatagramPacket(buffer, buffer.size, address, NTP_PORT)
            socket.send(request)

            val responseBuffer = ByteArray(NTP_PACKET_SIZE)
            val response = DatagramPacket(responseBuffer, responseBuffer.size)
            socket.receive(response)

            val responseTicks = timeProvider.elapsedRealtimeMs()
            val responseTimeMs = requestTimeMs + (responseTicks - requestTicks)

            val rawOriginateSeconds = read32(responseBuffer, ORIGINATE_TIME_OFFSET)
            val originateTime = if (rawOriginateSeconds == 0L) {
                requestTimeMs
            } else {
                readTimeStamp(responseBuffer, ORIGINATE_TIME_OFFSET)
            }
            val receiveTime = readTimeStamp(responseBuffer, RECEIVE_TIME_OFFSET)
            val transmitTime = readTimeStamp(responseBuffer, TRANSMIT_TIME_OFFSET)

            val clockOffset = ((receiveTime - originateTime) + (transmitTime - responseTimeMs)) / 2
            return responseTimeMs + clockOffset
        }
    }

    private fun read32(buffer: ByteArray, offset: Int): Long {
        val b0 = buffer[offset].toLong() and 0xFF
        val b1 = buffer[offset + 1].toLong() and 0xFF
        val b2 = buffer[offset + 2].toLong() and 0xFF
        val b3 = buffer[offset + 3].toLong() and 0xFF
        return (b0 shl 24) or (b1 shl 16) or (b2 shl 8) or b3
    }

    private fun readTimeStamp(buffer: ByteArray, offset: Int): Long {
        val seconds = read32(buffer, offset)
        val fraction = read32(buffer, offset + 4)
        return ((seconds - OFFSET_1900_TO_1970) * 1000L) + ((fraction * 1000L) / 0x100000000L)
    }

    private fun writeTimeStamp(buffer: ByteArray, offset: Int, timeMs: Long) {
        val seconds = timeMs / 1000L
        val milliseconds = timeMs - seconds * 1000L
        val ntpSeconds = seconds + OFFSET_1900_TO_1970
        buffer[offset] = (ntpSeconds shr 24).toByte()
        buffer[offset + 1] = (ntpSeconds shr 16).toByte()
        buffer[offset + 2] = (ntpSeconds shr 8).toByte()
        buffer[offset + 3] = ntpSeconds.toByte()

        val fraction = (milliseconds * 0x100000000L) / 1000L
        buffer[offset + 4] = (fraction shr 24).toByte()
        buffer[offset + 5] = (fraction shr 16).toByte()
        buffer[offset + 6] = (fraction shr 8).toByte()
        buffer[offset + 7] = (Math.random() * 255.0).toInt().toByte()
    }

    companion object {
        val DEFAULT_HOSTS = listOf("id.pool.ntp.org", "time.google.com")
        private const val NTP_PORT = 123
        private const val NTP_PACKET_SIZE = 48
        private const val ORIGINATE_TIME_OFFSET = 24
        private const val RECEIVE_TIME_OFFSET = 32
        private const val TRANSMIT_TIME_OFFSET = 40
        private const val OFFSET_1900_TO_1970 = 2208988800L
    }
}
