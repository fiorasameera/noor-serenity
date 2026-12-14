package id.masjid.signage.core.media

import android.content.Context
import android.net.Uri
import androidx.annotation.MainThread
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import java.io.File

/**
 * Holds a single shared ExoPlayer instance tuned for low-RAM Android TV boxes so two video
 * hardware codecs are never allocated simultaneously.
 */
@UnstableApi
class SharedExoPlayerHolder {
    private var player: ExoPlayer? = null

    @MainThread
    fun obtain(context: Context): ExoPlayer {
        val existing = player
        if (existing != null) {
            return existing
        }

        val loadControl = DefaultLoadControl.Builder()
            .setBufferDurationsMs(
                2_500,
                10_000,
                1_000,
                2_000,
            )
            .setTargetBufferBytes(8 * 1024 * 1024)
            .setPrioritizeTimeOverSizeThresholds(false)
            .build()

        return ExoPlayer.Builder(context.applicationContext)
            .setLoadControl(loadControl)
            .build()
            .apply {
                videoScalingMode = C.VIDEO_SCALING_MODE_SCALE_TO_FIT
                volume = 0f
                playWhenReady = true
            }
            .also { player = it }
    }

    @MainThread
    fun playLocalFile(
        context: Context,
        localFile: File,
        repeatOne: Boolean = false,
        muted: Boolean = true,
    ): ExoPlayer {
        val exo = obtain(context)
        exo.volume = if (muted) 0f else 1f
        exo.repeatMode = if (repeatOne) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
        exo.setMediaItem(MediaItem.fromUri(Uri.fromFile(localFile)))
        exo.prepare()
        exo.playWhenReady = true
        return exo
    }

    @MainThread
    fun stopAndClear() {
        player?.run {
            stop()
            clearMediaItems()
        }
    }

    @MainThread
    fun release() {
        player?.release()
        player = null
    }
}
