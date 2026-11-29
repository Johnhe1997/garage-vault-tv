package com.local.danbotv;

import org.junit.Test;
import static com.local.danbotv.TvPlaybackProfile.*;
import static org.junit.Assert.assertEquals;

public class TvPlaybackProfileTest {
    @Test public void identifiesSpecificModelsAndFallsBackForOtherTvs() {
        assertEquals(TCL_A400_PRO, detect("TCL", "", "TCL 65A400-Pro", "", "", "", ""));
        assertEquals(TCL_A400_PRO, detect("", "TCL", "Smart TV", "65A400 Pro", "", "", ""));
        assertEquals(HISENSE_R55, detect("Hisense", "", "55V1KD-R", "", "", "", ""));
        assertEquals(HISENSE_R55, detect("Hisense", "Hisense", "VIDAA_TV", "VIDAA_TV", "MT9603", "V1KR_WIFI6", "mt9952"));
        assertEquals(UNIVERSAL, detect("Hisense", "Hisense", "VIDAA_TV", "VIDAA_TV", "MT9603", "other", "mt9952"));
        assertEquals(UNIVERSAL, detect("TCL", "TCL", "75A400 Pro", "", "", "", ""));
        assertEquals(UNIVERSAL, detect("TCL", "TCL", "65A400", "", "", "", ""));
        assertEquals(UNIVERSAL, detect("Other", "", "65A400 Pro", "", "", "", ""));
        assertEquals(UNIVERSAL, detect(null, null, null, null, null, null, null));
    }
}
