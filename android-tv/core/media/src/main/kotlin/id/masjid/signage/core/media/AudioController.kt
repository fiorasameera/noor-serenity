package id.masjid.signage.core.media

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import androidx.annotation.RawRes

/**
 * Manages bundled audio cues (beep and tarhim) while ensuring only one playback stream is active.
 */
class AudioController {
    private var activePlayer: MediaPlayer? = null

    @Synchronized
    fun playRawResource(
        context: Context,
        @RawRes rawResId: Int,
        volume: Float = 1f,
        onCompleted: (() -> Unit)? = null,
    ): Boolean {
        stopAll()
        val afd = runCatching { context.resources.openRawResourceFd(rawResId) }.getOrNull()
            ?: return false

        return try {
            val mp = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                setVolume(volume.coerceIn(0f, 1f), volume.coerceIn(0f, 1f))
                setOnCompletionListener { finished ->
                    releasePlayer(finished)
                    onCompleted?.invoke()
                }
                setOnErrorListener { errored, _, _ ->
                    releasePlayer(errored)
                    onCompleted?.invoke()
                    true
                }
                prepare()
                start()
            }
            activePlayer = mp
            true
        } catch (_: Throwable) {
            stopAll()
            false
        } finally {
            runCatching { afd.close() }
        }
    }

    @Synchronized
    fun stopAll() {
        val current = activePlayer ?: return
        activePlayer = null
        runCatching {
            if (current.isPlaying) {
                current.stop()
            }
        }
        runCatching { current.release() }
    }

    @Synchronized
    private fun releasePlayer(target: MediaPlayer) {
        if (activePlayer === target) {
            activePlayer = null
        }
        runCatching { target.release() }
    }
}
