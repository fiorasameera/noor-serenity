package id.masjid.signage.core.security

import java.nio.ByteBuffer
import java.nio.CharBuffer
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import kotlin.experimental.xor

/**
 * Implementasi mandiri PBKDF2-HMAC-SHA256 sesuai RFC 8018 Section 5.2.
 * Bergantung hanya pada Mac("HmacSHA256") (tersedia sejak API 1) dan Base64 RFC 4648 mandiri
 * agar berjalan identik di Android 7.x (API 24-25) hingga API 36 serta WebCrypto Portal DKM.
 *
 * Format penyimpanan: "pbkdf2_sha256$<iterations>$<saltBase64NoPad>$<hashBase64NoPad>"
 */
object Pbkdf2Sha256 {
    private const val ALGORITHM = "HmacSHA256"
    private const val PREFIX = "pbkdf2_sha256"
    const val DEFAULT_ITERATIONS = 100_000
    private const val SALT_BYTES = 16
    private const val KEY_LENGTH_BYTES = 32

    fun hashPin(pin: CharArray, iterations: Int = DEFAULT_ITERATIONS): String {
        require(pin.isNotEmpty()) { "PIN tidak boleh kosong." }
        require(iterations in 10_000..500_000) { "Iterasi harus antara 10.000 s.d. 500.000." }

        val salt = ByteArray(SALT_BYTES).also { SecureRandom().nextBytes(it) }
        val derived = deriveKey(pin, salt, iterations, KEY_LENGTH_BYTES)
        return "$PREFIX$$iterations$${Base64NoPad.encode(salt)}$${Base64NoPad.encode(derived)}"
    }

    fun verifyPin(pin: CharArray, storedHash: String): Boolean {
        val parts = storedHash.split('$')
        if (parts.size != 4 || parts[0] != PREFIX) return false
        val iterations = parts[1].toIntOrNull() ?: return false
        if (iterations !in 10_000..500_000) return false

        val salt = Base64NoPad.decodeOrNull(parts[2]) ?: return false
        val expected = Base64NoPad.decodeOrNull(parts[3]) ?: return false
        if (salt.isEmpty() || expected.isEmpty()) return false

        val actual = deriveKey(pin, salt, iterations, expected.size)
        return MessageDigest.isEqual(actual, expected)
    }

    internal fun deriveKey(
        password: CharArray,
        salt: ByteArray,
        iterations: Int,
        dkLenBytes: Int,
    ): ByteArray {
        val encoded = Charsets.UTF_8.encode(CharBuffer.wrap(password))
        val passwordBytes = ByteArray(encoded.remaining()).also { encoded.get(it) }
        try {
            val mac = Mac.getInstance(ALGORITHM)
            mac.init(SecretKeySpec(passwordBytes, ALGORITHM))

            val hLen = mac.macLength
            val blocks = (dkLenBytes + hLen - 1) / hLen
            val result = ByteArray(dkLenBytes)
            val saltWithBlockIndex = salt.copyOf(salt.size + 4)

            for (blockIndex in 1..blocks) {
                ByteBuffer.wrap(saltWithBlockIndex, salt.size, 4).putInt(blockIndex)
                var u = mac.doFinal(saltWithBlockIndex)
                val t = u.copyOf()

                for (i in 2..iterations) {
                    u = mac.doFinal(u)
                    for (j in 0 until hLen) {
                        t[j] = t[j] xor u[j]
                    }
                }

                val offset = (blockIndex - 1) * hLen
                val length = minOf(hLen, dkLenBytes - offset)
                System.arraycopy(t, 0, result, offset, length)
            }
            return result
        } finally {
            passwordBytes.fill(0)
        }
    }
}

internal object Base64NoPad {
    private const val ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    private val REVERSE = IntArray(128) { -1 }.apply {
        ALPHABET.forEachIndexed { idx, ch -> this[ch.code] = idx }
    }

    fun encode(data: ByteArray): String {
        if (data.isEmpty()) return ""
        val out = StringBuilder((data.size * 4 + 2) / 3)
        var i = 0
        while (i < data.size) {
            val b0 = data[i].toInt() and 0xFF
            val hasB1 = i + 1 < data.size
            val hasB2 = i + 2 < data.size
            val b1 = if (hasB1) data[i + 1].toInt() and 0xFF else 0
            val b2 = if (hasB2) data[i + 2].toInt() and 0xFF else 0

            out.append(ALPHABET[b0 ushr 2])
            out.append(ALPHABET[((b0 and 0x03) shl 4) or (b1 ushr 4)])
            if (hasB1) out.append(ALPHABET[((b1 and 0x0F) shl 2) or (b2 ushr 6)])
            if (hasB2) out.append(ALPHABET[b2 and 0x3F])
            i += 3
        }
        return out.toString()
    }

    fun decodeOrNull(input: String): ByteArray? {
        val clean = input.trimEnd('=')
        if (clean.isEmpty()) return ByteArray(0)
        val mod = clean.length % 4
        if (mod == 1) return null

        val outLen = (clean.length * 3) / 4
        val out = ByteArray(outLen)
        var outIdx = 0
        var buffer = 0
        var bitsLeft = 0

        for (ch in clean) {
            val code = ch.code
            if (code >= 128) return null
            val val6 = REVERSE[code]
            if (val6 < 0) return null

            buffer = (buffer shl 6) or val6
            bitsLeft += 6
            if (bitsLeft >= 8) {
                bitsLeft -= 8
                out[outIdx++] = ((buffer ushr bitsLeft) and 0xFF).toByte()
            }
        }
        return out
    }
}
