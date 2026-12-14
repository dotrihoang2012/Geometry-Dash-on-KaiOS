/* Assets -- sprite sheets + atlas loader (ES5)
   Loading: GJ_LaunchSheet-hd.png + slidergroove-hd.png + sliderBar-hd.png
   Main: GJ_GameSheet-hd.png + game-atlas.json (blocks, spikes, rings...)
   Menu: GJ_GameSheet04.png + GJ_GameSheet03-hd.png + GJ_GameSheet03.png + menu-atlas.json
   Provides drawSprite(ctx, name, dx, dy, dw, dh) for renderer */
window.Assets = (function () {
  /* Nhung san BUILTIN_MENU_ATLAS va BUILTIN_GAME_ATLAS de chay truc tiep qua file:// khong bi chan CORS XHR */
  var BUILTIN_MENU_ATLAS = {
    'GJ_logo_001.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 1, y: 1, w: 852, h: 98 },
    'RobTopLogoBig_001.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 371, y: 101, w: 292, h: 103 },
    'cocos2DxLogo.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 328, y: 206, w: 180, h: 48 },
    'fmodLogo.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 510, y: 206, w: 180, h: 48 },
    'GJ_lite_001.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 692, y: 181, w: 178, h: 60 },
    'GJ_md_001.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 1, y: 101, w: 368, h: 71 },
    'gj_subzeroLogo_001.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 1, y: 174, w: 325, h: 79 },
    'gj_worldLogo_001.png': { sheet: 'GJ_LaunchSheet-hd.png', x: 665, y: 101, w: 268, h: 78 },
    'slidergroove-hd.png': { sheet: 'slidergroove-hd.png', x: 0, y: 0, w: 420, h: 32 },
    'sliderBar-hd.png': { sheet: 'sliderBar-hd.png', x: 0, y: 0, w: 64, h: 16 },
    'GJ_playBtn_001.png': { sheet: 'GJ_GameSheet04.png', x: 392, y: 65, w: 106, h: 106 },
    'GJ_createBtn_001.png': { sheet: 'GJ_GameSheet04.png', x: 103, y: 64, w: 101, h: 101 },
    'GJ_creatorBtn_001.png': { sheet: 'GJ_GameSheet04.png', x: 205, y: 215, w: 68, h: 68 },
    'GJ_garageBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 966, y: 931, w: 134, h: 134 },
    'GJ_closeBtn_001.png': { sheet: 'GJ_GameSheet03.png', x: 623, y: 502, w: 46, h: 48 },
    'GJ_dailyRewardBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1403, y: 328, w: 95, h: 84 },
    'GJ_achBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 126, y: 920, w: 100, h: 102 },
    'GJ_optionsBtn_001.png': { sheet: 'GJ_GameSheet03.png', x: 506, y: 590, w: 51, h: 52 },
    'GJ_statsBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 122, y: 1433, w: 99, h: 102, rot: true },
    'GJ_ngBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1100, y: 1169, w: 100, h: 102, rot: true },
    'robtoplogo_small.png': { sheet: 'GJ_GameSheet03-hd.png', x: 227, y: 619, w: 200, h: 56 },
    'GJ_moreGamesBtn_001.png': { sheet: 'GJ_GameSheet04.png', x: 504, y: 1, w: 83, h: 68 },
    'GJ_arrow_01_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 509, y: 887, w: 63, h: 77 },
    'GJ_topBar_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 789, y: 235, w: 613, h: 72 },
    'GJ_sideArt_001.png': { sheet: 'GJ_GameSheet03.png', x: 354, y: 299, w: 72, h: 71 },
    'GJ_infoIcon_001.png': { sheet: 'GJ_GameSheet03.png', x: 923, y: 961, w: 23, h: 23 },
    'navArrowBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 357, y: 976, w: 53, h: 121 },
    'gj_navDotBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 185, y: 877, w: 41, h: 42 },
    'gj_navDotBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 924, y: 1038, w: 41, h: 42 },
    'GJ_starsIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 649, y: 1681, w: 47, h: 47 },
    'currencyOrbIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 186, y: 715, w: 40, h: 37 },
    'currencyOrb_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 670, y: 329, w: 40, h: 40 },
    'GJ_newBest_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 789, y: 308, w: 573, h: 97 },
    'GJ_nameTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 573, y: 252, w: 176, h: 76 },
    'GJ_levelComplete_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 91, w: 752, h: 87 },
    'GJ_practiceComplete_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 179, w: 750, h: 72 },
    'GJ_coinsIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1038, y: 1999, w: 46, h: 46 },
    'GJ_coinsIcon_gray_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1085, y: 1999, w: 46, h: 46 },
    'diffIcon_01_btn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 718, y: 1906, w: 60, h: 60 },
    'diffIcon_02_btn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 743, y: 1844, w: 60, h: 60 },
    'diffIcon_03_btn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 585, y: 1783, w: 60, h: 60 },
    'diffIcon_04_btn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 646, y: 1783, w: 60, h: 60 },
    'diffIcon_05_btn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 728, y: 1968, w: 60, h: 60 },
    'diffIcon_06_btn_001.png': { sheet: 'GJ_GameSheet03.png', x: 777, y: 446, w: 34, h: 32 },
    'theTowerDoor_001.png': { sheet: 'GJ_GameSheet04.png', x: 275, y: 45, w: 116, h: 115 },
    'theTowerLabel_001.png': { sheet: 'GJ_GameSheet04.png', x: 498, y: 207, w: 90, h: 42 },
    'GJ_practiceBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 1110, w: 121, h: 123, rot: true },
    'GJ_normalBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 227, y: 1014, w: 121, h: 123, rot: true },
    'GJ_playBtn2_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1136, y: 592, w: 155, h: 157, rot: true },
    'GJ_menuBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 988, w: 121, h: 123, rot: true },
    'GJ_replayBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 227, y: 1136, w: 121, h: 123, rot: true },
    'GJ_practiceTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1116, y: 748, w: 139, h: 76 },
    'sliderthumb-hd.png': { sheet: 'sliderthumb-hd.png', x: 0, y: 0, w: 76, h: 76 },
    'sliderthumbsel-hd.png': { sheet: 'sliderthumbsel-hd.png', x: 0, y: 0, w: 76, h: 76 },
    'gj_fbIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 509, y: 1247, w: 63, h: 63 },
    'gj_twIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 512, y: 1844, w: 62, h: 61, rot: true },
    'gj_ytIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 509, y: 1311, w: 63, h: 63 },
    'gj_twitchIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 483, y: 1968, w: 62, h: 61, rot: true },
    'gj_discordIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 388, y: 1844, w: 62, h: 61, rot: true },
    'GJ_chrSel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 968, y: 522, w: 167, h: 79 },
    'GJ_lvlEdit_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1689, y: 750, w: 116, h: 78 },
    'GJ_table_top_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 0, w: 788, h: 90 },
    'GJ_table_bottom_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 789, y: 57, w: 778, h: 87 },
    'GJ_table_side_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 362, y: 847, w: 48, h: 128 },
    'GJ_arrow_03_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 509, y: 1042, w: 63, h: 76 },
    'GJ_checkOn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1332, y: 548, w: 70, h: 69 },
    'GJ_checkOff_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 325, y: 1844, w: 62, h: 62 },
    'GJ_lock_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 125, y: 1685, w: 46, h: 55, rot: true },
    'GJ_lockGray_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 181, y: 1685, w: 46, h: 55, rot: true },
    'GJ_lock_open_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 697, y: 1844, w: 45, h: 61 },
    'GJ_secretLock_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1153, y: 465, w: 126, h: 178, rot: true },
    'secretDoorBtn2_open_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 966, y: 796, w: 137, h: 134 },
    'secretDoorBtn_closed_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1982, y: 1026, w: 66, h: 89 },
    'secretDoorBtn_open_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1958, y: 1116, w: 93, h: 89, rot: true },
    'GJ_bigGoldKey_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1938, y: 1303, w: 91, h: 56 },
    'GJ_coinsIcon2_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 991, y: 1966, w: 46, h: 46 },
    'GJ_moonsIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 188, y: 635, w: 38, h: 38 },
    'GJ_diamondsIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 750, y: 326, w: 43, h: 38, rot: true },
    'GJ_demonIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 114, y: 1759, w: 53, h: 51 },
    'GJ_hammerIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 650, y: 1586, w: 48, h: 43 },
    'top_tab_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 853, w: 184, h: 61 },
    'top_tab_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 787, y: 406, w: 184, h: 60 },
    'friends_tab_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1157, y: 406, w: 184, h: 58 },
    'friends_tab_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 972, y: 406, w: 184, h: 58 },
    'global_tab_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 791, w: 184, h: 61 },
    'global_tab_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 227, y: 676, w: 185, h: 60 },
    'creators_tab_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 511, y: 549, w: 184, h: 61, rot: true },
    'creators_tab_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 668, w: 185, h: 60 },
    'rankIcon_1_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1240, y: 900, w: 64, h: 53, rot: true },
    'rankIcon_top10_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 463, y: 1759, w: 60, h: 50 },
    'rankIcon_top50_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 51, y: 1911, w: 56, h: 46, rot: true },
    'rankIcon_top100_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1860, y: 1735, w: 52, h: 43 },
    'rankIcon_top200_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 573, y: 329, w: 48, h: 40 },
    'rankIcon_top500_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1444, y: 1594, w: 44, h: 36, rot: true },
    'rankIcon_top1000_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1059, y: 1841, w: 42, h: 35 },
    'rankIcon_top2500_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1236, y: 1852, w: 38, h: 31 },
    'rankIcon_top5000_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1236, y: 1884, w: 38, h: 31 },
    'rankIcon_top10000_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 63, y: 1811, w: 38, h: 31 },
    'rankIcon_all_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 2009, y: 1570, w: 38, h: 31 },
    'modBadge_01_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 759, y: 1739, w: 44, h: 44 },
    'modBadge_02_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1798, y: 1749, w: 44, h: 44 },
    'modBadge_03_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1675, y: 1740, w: 44, h: 44 },
    'GJ_youtubeTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 968, y: 602, w: 150, h: 43 },
    'GJ_followTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 2014, y: 218, w: 103, h: 34, rot: true },
    'GJ_myListsTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1906, y: 402, w: 97, h: 34, rot: true },
    'GJ_myLevelsTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 676, y: 1196, w: 67, h: 23, rot: true },
    'gj_heartOff_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 402, y: 1751, w: 60, h: 58 },
    'gj_heartOn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 524, y: 1784, w: 60, h: 58 },
    'gj_instaIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 359, y: 1968, w: 62, h: 61, rot: true },
    'gj_tiktokIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 421, y: 1968, w: 62, h: 61, rot: true },
    'btn_chatHistory_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 472, y: 1907, w: 60, h: 61, rot: true },
    'accountBtn_blocked_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 787, y: 1294, w: 84, h: 83 },
    'accountBtn_myLists_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 699, y: 1444, w: 83, h: 82 },
    'accountBtn_myLevels_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 967, y: 1300, w: 84, h: 83 },
    'garageRope_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1104, y: 869, w: 74, h: 135, rot: true },
    'shopRope_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 490, w: 144, h: 226, rot: true },
    'GJ_shardsBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1352, y: 1666, w: 71, h: 72, rot: true },
    'GJ_paintBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1497, y: 744, w: 79, h: 69, rot: true },
    'gj_iconBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1168, y: 1903, w: 64, h: 65, rot: true },
    'gj_iconBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1275, y: 1838, w: 64, h: 65, rot: true },
    'gj_shipBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 237, y: 1685, w: 64, h: 65 },
    'gj_shipBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 130, y: 1844, w: 64, h: 65 },
    'gj_ballBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1102, y: 1846, w: 64, h: 65, rot: true },
    'gj_ballBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1170, y: 1838, w: 64, h: 65, rot: true },
    'gj_birdBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1624, y: 1637, w: 64, h: 65, rot: true },
    'gj_birdBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1739, y: 1598, w: 64, h: 65, rot: true },
    'gj_dartBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1481, y: 1732, w: 64, h: 65, rot: true },
    'gj_dartBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1548, y: 1675, w: 64, h: 65, rot: true },
    'gj_robotBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 65, y: 1968, w: 64, h: 65 },
    'gj_robotBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 65, y: 1844, w: 64, h: 65 },
    'gj_spiderBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 195, y: 1844, w: 64, h: 65 },
    'gj_spiderBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 130, y: 1968, w: 64, h: 65 },
    'gj_swingBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 367, y: 1685, w: 64, h: 65 },
    'gj_swingBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 302, y: 1685, w: 64, h: 65 },
    'gj_jetpackBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 1844, w: 64, h: 65 },
    'gj_jetpackBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 1968, w: 64, h: 65 },
    'gj_streakBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 260, y: 1844, w: 64, h: 65 },
    'gj_streakBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 195, y: 1968, w: 64, h: 65 },
    'gj_explosionBtn_on_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1344, y: 1803, w: 64, h: 65, rot: true },
    'gj_explosionBtn_off_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1413, y: 1747, w: 64, h: 65, rot: true },
    'plushies_001.png': { sheet: 'GJ_ShopSheet.png', x: 529, y: 464, w: 94, h: 55 },
    'shopBG_001.png': { sheet: 'GJ_ShopSheet01.png', x: 1, y: 1, w: 480, h: 320 },
    'storeDesk_001.png': { sheet: 'GJ_ShopSheet01.png', x: 1, y: 322, w: 464, h: 195 },
    'shopSign_001.png': { sheet: 'GJ_ShopSheet01.png', x: 482, y: 143, w: 139, h: 72, rot: true },
    'shopKeeper_torso_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 379, y: 518, w: 52, h: 36 },
    'shopKeeper_head_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 39, y: 518, w: 67, h: 33 },
    'shopKeeper_jaw_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 311, y: 518, w: 67, h: 25 },
    'shopKeeper_jaw_02_001.png': { sheet: 'GJ_ShopSheet01.png', x: 311, y: 544, w: 67, h: 25 },
    'shopKeeper_jaw_03_001.png': { sheet: 'GJ_ShopSheet01.png', x: 243, y: 518, w: 67, h: 27 },
    'shopKeeper_eye_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 550, y: 302, w: 18, h: 18 },
    'shopKeeper_eye_02_001.png': { sheet: 'GJ_ShopSheet01.png', x: 555, y: 203, w: 18, h: 14, rot: true },
    'shopKeeper_eye_03_001.png': { sheet: 'GJ_ShopSheet01.png', x: 401, y: 555, w: 18, h: 10 },
    'shopKeeper_eye_04_001.png': { sheet: 'GJ_ShopSheet01.png', x: 401, y: 566, w: 15, h: 5 },
    'shopKeeper_eye_05_001.png': { sheet: 'GJ_ShopSheet01.png', x: 482, y: 317, w: 16, h: 4 },
    'shopKeeper_pupil_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 526, y: 505, w: 7, h: 7 },
    'shopKeeper_pupil_02_001.png': { sheet: 'GJ_ShopSheet01.png', x: 417, y: 566, w: 7, h: 5 },
    'shopKeeper_hand_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 475, y: 548, w: 21, h: 12 },
    'shopKeeper_mouth_01_001.png': { sheet: 'GJ_ShopSheet01.png', x: 518, y: 516, w: 42, h: 42 },
    'GJ_freeChestBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 701, y: 1002, w: 92, h: 85, rot: true },
    'rewardCorner_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 411, y: 1151, w: 97, h: 97 },
    'rewardsLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1568, y: 326, w: 372, h: 75 },
    'chest_01_01_001.png': { sheet: 'GJ_ShopSheet.png', x: 1, y: 643, w: 99, h: 80, rot: true },
    'chest_01_02_001.png': { sheet: 'GJ_ShopSheet.png', x: 246, y: 534, w: 96, h: 77, rot: true },
    'chest_01_03_001.png': { sheet: 'GJ_ShopSheet.png', x: 248, y: 324, w: 96, h: 81, rot: true },
    'chest_01_03_glow_001.png': { sheet: 'GJ_ShopSheet.png', x: 413, y: 45, w: 164, h: 35 },
    'chest_01_04_001.png': { sheet: 'GJ_ShopSheet.png', x: 204, y: 638, w: 96, h: 43, rot: true },
    'chest_01_04_back_001.png': { sheet: 'GJ_ShopSheet.png', x: 444, y: 613, w: 81, h: 50 },
    'chest_01_04_glow_001.png': { sheet: 'GJ_ShopSheet.png', x: 444, y: 664, w: 74, h: 39 },
    'chest_02_01_001.png': { sheet: 'GJ_ShopSheet.png', x: 332, y: 105, w: 125, h: 101, rot: true },
    'chest_02_02_001.png': { sheet: 'GJ_ShopSheet.png', x: 330, y: 231, w: 121, h: 97 },
    'chest_02_03_001.png': { sheet: 'GJ_ShopSheet.png', x: 434, y: 81, w: 121, h: 101 },
    'chest_02_03_glow_001.png': { sheet: 'GJ_ShopSheet.png', x: 207, y: 61, w: 205, h: 43 },
    'chest_02_04_001.png': { sheet: 'GJ_ShopSheet.png', x: 554, y: 299, w: 121, h: 54 },
    'chest_02_04_back_001.png': { sheet: 'GJ_ShopSheet.png', x: 679, y: 99, w: 101, h: 61, rot: true },
    'chest_02_04_glow_001.png': { sheet: 'GJ_ShopSheet.png', x: 322, y: 691, w: 92, h: 48 },
    'chest_03_02_001.png': { sheet: 'GJ_ShopSheet.png', x: 82, y: 643, w: 121, h: 97 },
    'chest_03_03_001.png': { sheet: 'GJ_ShopSheet.png', x: 452, y: 183, w: 121, h: 101, rot: true },
    'chest_03_03_glow_001.png': { sheet: 'GJ_ShopSheet.png', x: 207, y: 61, w: 205, h: 43 },
    'chest_03_04_001.png': { sheet: 'GJ_ShopSheet.png', x: 554, y: 354, w: 121, h: 54 },
    'chest_03_04_back_001.png': { sheet: 'GJ_ShopSheet.png', x: 676, y: 201, w: 101, h: 61, rot: true },
    'chest_04_02_001.png': { sheet: 'GJ_ShopSheet.png', x: 126, y: 317, w: 121, h: 97 },
    'chest_04_03_001.png': { sheet: 'GJ_ShopSheet.png', x: 554, y: 197, w: 121, h: 101 },
    'chest_04_03_glow_001.png': { sheet: 'GJ_ShopSheet.png', x: 413, y: 1, w: 205, h: 43 },
    'chest_04_04_001.png': { sheet: 'GJ_ShopSheet.png', x: 330, y: 329, w: 121, h: 54 },
    'chest_04_04_back_001.png': { sheet: 'GJ_ShopSheet.png', x: 452, y: 305, w: 101, h: 61 },
    'shopRope2_001.png': { sheet: 'GJ_ShopSheet.png', x: 624, y: 464, w: 49, h: 68 },
    'shopRope3_001.png': { sheet: 'GJ_ShopSheet.png', x: 667, y: 548, w: 43, h: 68, rot: true },
    'shopRope4_001.png': { sheet: 'GJ_ShopSheet.png', x: 622, y: 533, w: 44, h: 68 },
    'shopRope5_001.png': { sheet: 'GJ_ShopSheet.png', x: 674, y: 498, w: 49, h: 68, rot: true },
    'gj_rdIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 450, y: 1844, w: 62, h: 61, rot: true },
    'chest_01_03_back_001.png': { sheet: 'GJ_ShopSheet.png', x: 415, y: 733, w: 76, h: 8 },
    'chest_02_03_back_001.png': { sheet: 'GJ_ShopSheet.png', x: 452, y: 429, w: 95, h: 17 },
    'chest_glow_bg_001.png': { sheet: 'GJ_ShopSheet.png', x: 667, y: 592, w: 52, h: 25 },
    'chest_shadow_001.png': { sheet: 'GJ_ShopSheet.png', x: 124, y: 619, w: 120, h: 18 },
    'GJ_rewardBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1941, y: 534, w: 107, h: 106 },
    'GJ_bigDiamond_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 101, y: 1533, w: 100, h: 91 },
    'GJ_bigKey_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1827, y: 1540, w: 85, h: 51 },
    'fireShardBig_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1958, y: 249, w: 55, h: 71 },
    'iceShardBig_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 731, y: 552, w: 55, h: 71 },
    'poisonShardBig_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 731, y: 696, w: 55, h: 71 },
    'shadowShardBig_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1017, y: 1654, w: 55, h: 71, rot: true },
    'lavaShardBig_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 731, y: 624, w: 55, h: 71 },
    'fireShardSmall_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 945, y: 672, w: 21, h: 27 },
    'iceShardSmall_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 945, y: 700, w: 21, h: 27 },
    'poisonShardSmall_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1072, y: 1148, w: 21, h: 27, rot: true },
    'shadowShardSmall_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 890, y: 1101, w: 21, h: 27, rot: true },
    'lavaShardSmall_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1072, y: 1126, w: 21, h: 27, rot: true },
    'bonusShardSmall_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1906, y: 604, w: 33, h: 35 },
    'GJ_completesIcon_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 362, y: 799, w: 49, h: 47 },
    'GJ_select_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1481, y: 1590, w: 74, h: 74 },
    'dailyLevelCorner_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 411, y: 955, w: 97, h: 97 },
    'label_shards_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 356, w: 246, h: 66 },
    'label_of_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 890, y: 1123, w: 75, h: 48 },
    'label_power_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 423, w: 227, h: 66 },
    'GJ_unlockTxt_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 247, y: 449, w: 212, h: 36 },
    'fireShardLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 243, y: 519, w: 205, h: 32 },
    'iceShardLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 635, w: 187, h: 32 },
    'poisonShardLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 257, y: 323, w: 253, h: 32 },
    'shadowShardLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1568, y: 464, w: 271, h: 32 },
    'lavaShardLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 247, y: 486, w: 210, h: 32 },
    'bonusShardLabel_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 0, y: 323, w: 256, h: 32 },
    'GJ_colorBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1104, y: 1640, w: 71, h: 71 },
    'GJ_downloadBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1288, y: 1483, w: 76, h: 77, rot: true },
    'GJ_cancelDownloadBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 409, y: 1608, w: 76, h: 77, rot: true },
    'GJ_playMusicBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 699, y: 1604, w: 76, h: 77, rot: true },
    'GJ_stopMusicBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 939, y: 1600, w: 76, h: 77, rot: true },
    'GJ_deleteSongBtn_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1366, y: 1445, w: 76, h: 77, rot: true },
    'square01_001-hd.png': { sheet: 'square01_001-hd.png', x: 0, y: 0, w: 188, h: 188 },
    'square02_001-hd.png': { sheet: 'square02_001-hd.png', x: 0, y: 0, w: 160, h: 160 },
    'square02b_001-hd.png': { sheet: 'square02b_001-hd.png', x: 0, y: 0, w: 160, h: 160 },
    'GJ_square01-hd.png': { sheet: 'GJ_square01-hd.png', x: 0, y: 0, w: 160, h: 160 },
    'GJ_square02-hd.png': { sheet: 'GJ_square02-hd.png', x: 0, y: 0, w: 160, h: 160 },
    'GJ_square04-hd.png': { sheet: 'GJ_square04-hd.png', x: 0, y: 0, w: 160, h: 160 },
    'GJ_square05-hd.png': { sheet: 'GJ_square05-hd.png', x: 0, y: 0, w: 160, h: 160 },
    'GJ_button_01-hd.png': { sheet: 'GJ_button_01-hd.png', x: 0, y: 0, w: 80, h: 80 },
    'GJ_button_02-hd.png': { sheet: 'GJ_button_02-hd.png', x: 0, y: 0, w: 80, h: 80 },
    'GJ_button_04-hd.png': { sheet: 'GJ_button_04-hd.png', x: 0, y: 0, w: 80, h: 80 },
    'dialogIcon_002.png': { sheet: 'dialogIcon_002.png', x: 0, y: 0, w: 70, h: 75 },
    /* SecretSheet.png (743x117) - Vault of Secrets (The Keymaster) & Chamber of Time */
    'GJ_secretLock2_001.png': { sheet: 'SecretSheet.png', x: 520, y: 1, w: 70, h: 72 },
    'GJ_secretLock2_2_001.png': { sheet: 'SecretSheet.png', x: 649, y: 76, w: 37, h: 44, rot: true },
    'secretDoor_closed_001.png': { sheet: 'SecretSheet.png', x: 593, y: 1, w: 55, h: 72 },
    'secretDoor_open_001.png': { sheet: 'SecretSheet.png', x: 445, y: 1, w: 75, h: 72, rot: true },
    /* TreasureRoomSheet.png (912x61) - The Treasure Room */
    'treasureRoomLabel_001.png': { sheet: 'TreasureRoomSheet.png', x: 538, y: 1, w: 310, h: 33 },
    'treasureRoomGround_001.png': { sheet: 'TreasureRoomSheet.png', x: 1, y: 1, w: 534, h: 27 },
    'treasureRoomSpiderweb_001.png': { sheet: 'TreasureRoomSheet.png', x: 851, y: 1, w: 60, h: 59 },
    'chestPlatform_01_001.png': { sheet: 'TreasureRoomSheet.png', x: 1, y: 31, w: 80, h: 18 },
    'tier1label_001.png': { sheet: 'TreasureRoomSheet.png', x: 165, y: 31, w: 74, h: 26 },
    'tier2label_001.png': { sheet: 'TreasureRoomSheet.png', x: 84, y: 31, w: 78, h: 26 },
    'chest_03_price_001.png': { sheet: 'TreasureRoomSheet.png', x: 242, y: 31, w: 55, h: 17 },
    'chest_04_price_001.png': { sheet: 'TreasureRoomSheet.png', x: 300, y: 31, w: 55, h: 17 },
    'chest_05_price_001.png': { sheet: 'TreasureRoomSheet.png', x: 358, y: 31, w: 55, h: 17 },
    'chest_06_price_001.png': { sheet: 'TreasureRoomSheet.png', x: 416, y: 31, w: 55, h: 17 },
    'chest_07_price_001.png': { sheet: 'TreasureRoomSheet.png', x: 474, y: 31, w: 55, h: 17 },
    'chest_08_price_001.png': { sheet: 'TreasureRoomSheet.png', x: 532, y: 37, w: 55, h: 17 },
    'playerSquare_001.png': { sheet: 'GJ_GameSheet03-hd.png', x: 1399, y: 1868, w: 60, h: 60 },
    'ship_01_001.png': { sheet: 'ship_01-hd.png', x: 106, y: 2, w: 75, h: 45 },
    'ship_01_2_001.png': { sheet: 'ship_01-hd.png', x: 83, y: 2, w: 48, h: 21, rot: true },
    'ship_01_glow_001.png': { sheet: 'ship_01-hd.png', x: 2, y: 2, w: 79, h: 49 },
    'game_bg_01_001.png': { sheet: 'game_bg_01_001.png', x: 0, y: 0, w: 512, h: 512 },
    'groundSquare_01_001.png': { sheet: 'groundSquare_01_001.png', x: 0, y: 0, w: 128, h: 128 },
    'playerExplosion_16_002.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1463, y: 1340, w: 258, h: 256 },
    'playerExplosion_16_003.png': { sheet: 'PlayerExplosion_16-hd.png', x: 707, y: 1370, w: 352, h: 350, rot: true },
    'playerExplosion_16_004.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1344, y: 909, w: 428, h: 424, rot: true },
    'playerExplosion_16_005.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1, y: 1, w: 460, h: 458 },
    'playerExplosion_16_006.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1, y: 462, w: 460, h: 458 },
    'playerExplosion_16_007.png': { sheet: 'PlayerExplosion_16-hd.png', x: 464, y: 1, w: 460, h: 458 },
    'playerExplosion_16_008.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1, y: 923, w: 460, h: 458 },
    'playerExplosion_16_009.png': { sheet: 'PlayerExplosion_16-hd.png', x: 464, y: 462, w: 460, h: 458 },
    'playerExplosion_16_010.png': { sheet: 'PlayerExplosion_16-hd.png', x: 927, y: 1, w: 460, h: 458 },
    'playerExplosion_16_011.png': { sheet: 'PlayerExplosion_16-hd.png', x: 464, y: 923, w: 446, h: 444 },
    'playerExplosion_16_012.png': { sheet: 'PlayerExplosion_16-hd.png', x: 927, y: 462, w: 446, h: 444 },
    'playerExplosion_16_013.png': { sheet: 'PlayerExplosion_16-hd.png', x: 913, y: 923, w: 428, h: 430, rot: true },
    'playerExplosion_16_014.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1060, y: 1356, w: 400, h: 402 },
    'playerExplosion_16_015.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1390, y: 1, w: 352, h: 380 },
    'playerExplosion_16_016.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1, y: 1384, w: 354, h: 382 },
    'playerExplosion_16_017.png': { sheet: 'PlayerExplosion_16-hd.png', x: 358, y: 1384, w: 346, h: 378 },
    'playerExplosion_16_018.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1390, y: 384, w: 236, h: 234 },
    'playerExplosion_16_019.png': { sheet: 'PlayerExplosion_16-hd.png', x: 1376, y: 621, w: 228, h: 232 }
  };

  var BUILTIN_GAME_ATLAS = {
    'block001_05_001.png': { x: 1048, y: 681, w: 60, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'spike_01_001.png': { x: 1617, y: 1766, w: 60, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'd_spikeart_01_001.png': { x: 1737, y: 696, w: 24, h: 80, sheet: 'GJ_GameSheet-hd.png' },
    'teleportRing_001.png': { x: 715, y: 433, w: 73, h: 73, sheet: 'GJ_GameSheet-hd.png' },
    'gravbump_01_001.png': { x: 1321, y: 1521, w: 50, h: 12, sheet: 'GJ_GameSheet-hd.png' },
    'gravJumpRing_01_001.png': { x: 1210, y: 738, w: 59, h: 59, sheet: 'GJ_GameSheet-hd.png' },
    'gravring_01_001.png': { x: 1849, y: 1838, w: 60, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'sawblade_02_001.png': { x: 1, y: 653, w: 120, h: 120, sheet: 'GJ_GameSheet-hd.png' },
    'floorLine_001.png': { x: 1, y: 1, w: 888, h: 3, sheet: 'GJ_GameSheet-hd.png' },
    'checkpoint_01_001.png': { x: 1531, y: 263, w: 34, h: 63, sheet: 'GJ_GameSheet02-hd.png' },
    'spiderRing_001.png': { x: 891, y: 272, w: 78, h: 78, sheet: 'GJ_GameSheet-hd.png' },
    'spiderBump_001.png': { x: 1210, y: 1128, w: 57, h: 24, sheet: 'GJ_GameSheet-hd.png' },
    'chain_01_001.png': { x: 1, y: 237, w: 39, h: 139, sheet: 'GJ_GameSheet-hd.png' },
    'block001_05_color_001.png': { x: 1027, y: 649, w: 19, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'gravJumpRing_01_extra_001.png': { x: 308, y: 1625, w: 24, h: 24, sheet: 'GJ_GameSheet-hd.png' },
    'block002_01_001.png': { x: 1619, y: 898, w: 60, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'block003_part01_001.png': { x: 295, y: 1463, w: 28, h: 28, sheet: 'GJ_GameSheet-hd.png' },
    'block005_02_001.png': { x: 1571, y: 1124, w: 60, h: 46, sheet: 'GJ_GameSheet-hd.png' },
    'iceSpike_01_001.png': { x: 1737, y: 884, w: 61, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'colorSpike_01_001.png': { x: 1047, y: 1301, w: 60, h: 60, sheet: 'GJ_GameSheet-hd.png' },
    'colorSpike_01_color_001.png': { x: 1454, y: 994, w: 52, h: 53, sheet: 'GJ_GameSheet-hd.png' },
    'd_small_ball_01_001.png': { x: 831, y: 1825, w: 16, h: 16, sheet: 'GJ_GameSheet-hd.png' }
  };

  var atlas = BUILTIN_GAME_ATLAS;
  var menuAtlas = BUILTIN_MENU_ATLAS;
  var sheets = {}; /* png file -> Image */
  var _spCvCache = {}; /* name -> pre-unrotated 1x Canvas cho UI/menu buttons nho */
  var _spCvCount = 0;
  var _spCvPixels = 0; /* gioi han tong ~300K px (~1.2MB) cho cache sprite UI */
  var mainSheet = null;
  var ready = false;
  var onReady = null;
  var pending = 0;
  var totalAssets = 0;

  function _mergeInto(target, src) {
    if (!src) return;
    for (var k in src) {
      if (src.hasOwnProperty(k)) {
        target[k] = src[k];
      }
    }
  }

  function getJSON(path, cb) {
    pending++;
    totalAssets++;
    try {
      var xhr = new XMLHttpRequest();
      xhr.onload = function () {
        var data = null;
        if (xhr.status === 200 || xhr.status === 0) {
          try { data = JSON.parse(xhr.responseText); } catch (e) { data = null; }
        }
        if (data) cb(data);
        pending--;
        checkDone();
      };
      xhr.onerror = function () { pending--; checkDone(); };
      xhr.open('GET', path, true);
      xhr.send();
    } catch (e2) {
      pending--;
      checkDone();
    }
  }

  var SHEET_BASE_W = {
    'GJ_GameSheet-hd.png': 2048,
    'GJ_GameSheet02-hd.png': 1645,
    'GJ_GameSheet03-hd.png': 2048,
    'GJ_GameSheet03.png': 1024,
    'GJ_GameSheet04.png': 589,
    'GJ_LaunchSheet-hd.png': 934,
    'GJ_ShopSheet.png': 743,
    'GJ_ShopSheet01.png': 572,
    'SecretSheet.png': 743,
    'TreasureRoomSheet.png': 912,
    'FireSheet_01-hd.png': 2002,
    'PixelSheet_01-hd.png': 2006,
    'GJ_ParticleSheet-hd.png': 1507,
    'PlayerExplosion_16-hd.png': 1769,
    'square01_001-hd.png': 188,
    'square02_001-hd.png': 160,
    'square02b_001-hd.png': 160,
    'GJ_square01-hd.png': 160,
    'GJ_square02-hd.png': 160,
    'GJ_square04-hd.png': 160,
    'GJ_square05-hd.png': 160,
    'GJ_button_01-hd.png': 80,
    'GJ_button_02-hd.png': 80,
    'GJ_button_04-hd.png': 80,
    'game_bg_01_001.png': 512,
    'game_bg_02_001.png': 512,
    'game_bg_05_001.png': 512,
    'game_bg_07_001.png': 512,
    'game_bg_08_001.png': 512,
    'game_bg_11_001.png': 512,
    'game_bg_14_001.png': 512,
    'game_bg_25_001.png': 512,
    'groundSquare_01_001.png': 128,
    'groundSquare_02_001.png': 128,
    'groundSquare_04_001.png': 128,
    'groundSquare_05_001.png': 128,
    'groundSquare_08_001.png': 128,
    'groundSquare_09_001.png': 128,
    'groundSquare_12_001.png': 128,
    'groundSquare_17_001.png': 128
  };

  function _applySheetScale(file, img) {
    if (!img || !img.naturalWidth) return;
    var baseW = SHEET_BASE_W[file];
    if (baseW && img.naturalWidth < baseW) {
      img._sheetScale = img.naturalWidth / baseW;
    } else {
      img._sheetScale = 1;
    }
  }

  function loadImage(file) {
    pending++;
    totalAssets++;
    var img = new Image();
    img.onload = function () {
      _applySheetScale(file, img);
      pending--;
      checkDone();
    };
    img.onerror = function () { pending--; checkDone(); };
    img.src = 'assets/sprites/' + file;
    sheets[file] = img;
    return img;
  }

  function checkDone() {
    if (ready) return;
    if (pending <= 0) {
      ready = true;
      if (onReady) onReady();
    }
  }

  function getProgress() {
    if (ready || totalAssets <= 0) return 1.0;
    var done = totalAssets - pending;
    if (done < 0) done = 0;
    return done / totalAssets;
  }

  function load(onDone) {
    onReady = onDone;

    if (window.GAME_ATLAS) {
      _mergeInto(atlas, window.GAME_ATLAS);
    } else {
      getJSON('assets/sprites/game-atlas.json', function (d) {
        _mergeInto(atlas, d);
      });
    }

    if (window.MENU_ATLAS) {
      _mergeInto(menuAtlas, window.MENU_ATLAS);
    } else {
      getJSON('assets/sprites/menu-atlas.json', function (d) {
        _mergeInto(menuAtlas, d);
      });
    }

    /* 1. Uu tien nap ngay cac file cua man hinh Loading & Bitmap Fonts (bigFont.png, goldFont.png):
          - GJ_LaunchSheet-hd.png (chua icon GJ_logo_001, RobTopLogoBig_001, fmodLogo, cocos2DxLogo)
          - bigFont.png & goldFont.png (font Pusab goc cua GD)
          - slidergroove-hd.png (khung vien thanh loading)
          - sliderBar-hd.png (ruot thanh loading de to)
          - game_bg_01_001.png (nen o vuong) */
    loadImage('GJ_LaunchSheet-hd.png');
    loadImage('bigFont.png');
    loadImage('goldFont.png');
    loadImage('chatFont.png');
    loadImage('slidergroove-hd.png');
    loadImage('sliderBar-hd.png');
    loadImage('sliderthumb-hd.png');
    loadImage('sliderthumbsel-hd.png');
    loadImage('game_bg_01_001.png');

    /* 2. Menu sheets */
    loadImage('GJ_GameSheet04.png');
    loadImage('GJ_GameSheet03-hd.png');
    loadImage('GJ_GameSheet03.png');
    loadImage('GJ_ShopSheet.png');
    loadImage('square01_001-hd.png');
    loadImage('square02_001-hd.png');
    loadImage('square02b_001-hd.png');
    loadImage('GJ_square01-hd.png');
    loadImage('GJ_square02-hd.png');
    loadImage('GJ_square04-hd.png');
    loadImage('GJ_square05-hd.png');
    loadImage('dialogIcon_002.png');
    loadImage('GJ_button_01-hd.png');
    loadImage('GJ_button_02-hd.png');
    loadImage('GJ_button_04-hd.png');
    loadImage('groundSquare_01_001.png');
  }

  function loadImageLazy(file) {
    if (sheets[file]) return sheets[file];
    var img = new Image();
    img.onload = function () {
      _applySheetScale(file, img);
    };
    img.src = 'assets/sprites/' + file;
    sheets[file] = img;
    return img;
  }

  var _shopIconsLoaded = false;
  function ensureShopSheets() {
    loadImageLazy('GJ_ShopSheet.png');
    loadImageLazy('GJ_ShopSheet01.png');
    if (_shopIconsLoaded) return;
    _shopIconsLoaded = true;
    var sList = [
      'player_79.png', 'player_77.png', 'player_86.png', 'player_73.png', 'player_102.png', 'player_107.png',
      'player_140.png', 'player_109.png', 'player_113.png', 'player_162.png', 'player_191.png',
      'ship_27.png', 'bird_25.png', 'bird_23.png', 'bird_40.png',
      'player_ball_20.png', 'player_ball_19.png', 'player_ball_40.png', 'player_ball_57.png',
      'dart_21.png', 'dart_35.png', 'dart_38.png',
      'robot_12.png', 'robot_33.png', 'spider_02.png', 'spider_18.png', 'swing_07.png'
    ];
    for (var si = 0; si < sList.length; si++) loadImageLazy(sList[si]);
  }

  function ensureTowerSheets() {
    loadImageLazy('TowerSheet.png');
  }

  function ensureSecretSheets() {
    loadImageLazy('SecretSheet.png');
    loadImageLazy('TreasureRoomSheet.png');
  }

  var _menuBgLoaded = false;
  function ensureMenuBgSheets() {
    if (_menuBgLoaded) return;
    _menuBgLoaded = true;
    var list = [
      'player_35.png', 'player_48.png', 'player_65.png', 'player_82.png', 'player_98.png',
      'player_120.png', 'player_142.png', 'player_180.png', 'player_210.png', 'player_250.png',
      'ship_12.png', 'ship_25.png', 'ship_40.png', 'ship_55.png',
      'player_ball_12.png', 'player_ball_25.png', 'player_ball_40.png',
      'bird_15.png', 'bird_30.png', 'bird_45.png',
      'dart_12.png', 'dart_25.png', 'dart_40.png',
      'robot_10.png', 'robot_20.png', 'robot_30.png',
      'spider_08.png', 'spider_15.png',
      'swing_01.png', 'swing_05.png', 'swing_12.png'
    ];
    for (var i = 0; i < list.length; i++) loadImageLazy(list[i]);
  }

  function _loadSelectedIconSheet(prefix, idxVal, modCnt, suffix, fallbackSheet) {
    var n = (idxVal || 0) + 1;
    var exact = (n < 10) ? ('0' + n) : String(n);
    var r = getSpriteRect(prefix + exact + suffix);
    if (r && r.sheet) { loadImageLazy(r.sheet); return; }
    var fn = ((idxVal || 0) % modCnt) + 1;
    var fp = (fn < 10) ? ('0' + fn) : String(fn);
    if (fallbackSheet && fn === 1) loadImageLazy(fallbackSheet);
    else loadImageLazy(prefix + fp + '.png');
  }

  function ensureGarageSheets(tabIdx) {
    if (tabIdx === 'selected' || tabIdx === 'color') {
      loadImageLazy('ship_01-hd.png');
      var selCIdx = (window.MenuGarage && MenuGarage.getSelectedCube) ? MenuGarage.getSelectedCube() : 0;
      if (selCIdx === 26) loadImageLazy('player_154.png');
      else _loadSelectedIconSheet('player_', selCIdx, 27, '_001.png');
      var gSt0 = (window.MenuGarage && MenuGarage.getState) ? MenuGarage.getState() : null;
      var sb0 = (gSt0 && gSt0.selByTab) ? gSt0.selByTab : [];
      _loadSelectedIconSheet('ship_', sb0[1] || 0, 7, '_001.png', 'ship_01-hd.png');
      _loadSelectedIconSheet('player_ball_', sb0[2] || 0, 5, '_001.png');
      _loadSelectedIconSheet('bird_', sb0[3] || 0, 7, '_001.png');
      _loadSelectedIconSheet('dart_', sb0[4] || 0, 5, '_001.png');
      _loadSelectedIconSheet('robot_', sb0[5] || 0, 5, '_01_001.png');
      _loadSelectedIconSheet('spider_', sb0[6] || 0, 3, '_01_001.png');
      _loadSelectedIconSheet('swing_', sb0[7] || 0, 1, '_001.png');
      loadImageLazy('jetpack_01.png');
      return;
    }
    var isLD = !!(window.Renderer && ((Renderer.isLowDetail && Renderer.isLowDetail()) || (Renderer.getTextureQuality && Renderer.getTextureQuality() === 'low')));
    if (tabIdx === 0) {
      if (isLD && window.MenuGarage && MenuGarage.isIconUnlocked) {
        for (var piL = 0; piL < 26; piL++) {
          if (MenuGarage.isIconUnlocked(0, piL)) {
            var nL = piL + 1;
            loadImageLazy('player_' + (nL < 10 ? ('0' + nL) : nL) + '.png');
          }
        }
        if (MenuGarage.isIconUnlocked(0, 26)) loadImageLazy('player_154.png');
      } else {
        for (var pi0 = 1; pi0 <= 26; pi0++) loadImageLazy('player_' + (pi0 < 10 ? ('0' + pi0) : pi0) + '.png');
        loadImageLazy('player_154.png');
      }
      return;
    }
    if (tabIdx === 1) {
      loadImageLazy('ship_01-hd.png');
      for (var si1 = 2; si1 <= 7; si1++) loadImageLazy('ship_0' + si1 + '.png');
      return;
    }
    if (tabIdx === 2) {
      for (var bi2 = 1; bi2 <= 5; bi2++) loadImageLazy('player_ball_0' + bi2 + '.png');
      return;
    }
    if (tabIdx === 3) {
      for (var ui3 = 1; ui3 <= 7; ui3++) loadImageLazy('bird_0' + ui3 + '.png');
      return;
    }
    if (tabIdx === 4) {
      for (var wi4 = 1; wi4 <= 5; wi4++) loadImageLazy('dart_0' + wi4 + '.png');
      return;
    }
    if (tabIdx === 5) {
      for (var ri5 = 1; ri5 <= 5; ri5++) loadImageLazy('robot_0' + ri5 + '.png');
      return;
    }
    if (tabIdx === 6) {
      for (var spi6 = 1; spi6 <= 3; spi6++) loadImageLazy('spider_0' + spi6 + '.png');
      return;
    }
    if (tabIdx === 7) { loadImageLazy('swing_01.png'); return; }
    if (tabIdx === 8) { loadImageLazy('jetpack_01.png'); return; }
    if (tabIdx !== undefined && tabIdx !== null) return;

    loadImageLazy('ship_01-hd.png');
    for (var pi = 1; pi <= 26; pi++) {
      loadImageLazy('player_' + (pi < 10 ? ('0' + pi) : pi) + '.png');
    }
    loadImageLazy('player_154.png');
    for (var si = 2; si <= 7; si++) loadImageLazy('ship_0' + si + '.png');
    for (var bi = 1; bi <= 5; bi++) loadImageLazy('player_ball_0' + bi + '.png');
    for (var ui = 1; ui <= 7; ui++) loadImageLazy('bird_0' + ui + '.png');
    for (var wi = 1; wi <= 5; wi++) loadImageLazy('dart_0' + wi + '.png');
    for (var ri = 1; ri <= 5; ri++) loadImageLazy('robot_0' + ri + '.png');
    for (var spi = 1; spi <= 3; spi++) loadImageLazy('spider_0' + spi + '.png');
    loadImageLazy('swing_01.png');
    loadImageLazy('jetpack_01.png');
  }

  function ensureTutorialSheets() {
    for (var i = 1; i <= 5; i++) {
      loadImageLazy('tutorial_0' + i + '.png');
    }
  }

  var LVL_BG_TEX = {
    14: 'game_bg_02_001.png', 15: 'game_bg_05_001.png', 16: 'game_bg_05_001.png',
    17: 'game_bg_07_001.png', 18: 'game_bg_08_001.png', 19: 'game_bg_11_001.png',
    20: 'game_bg_14_001.png', 21: 'game_bg_25_001.png'
  };
  var LVL_GND_TEX = {
    14: 'groundSquare_02_001.png', 15: 'groundSquare_05_001.png', 16: 'groundSquare_05_001.png',
    17: 'groundSquare_04_001.png', 18: 'groundSquare_09_001.png', 19: 'groundSquare_08_001.png',
    20: 'groundSquare_12_001.png', 21: 'groundSquare_17_001.png'
  };

  function ensureLevelSheets(idx) {
    if (!mainSheet) {
      mainSheet = loadImageLazy('GJ_GameSheet-hd.png');
    }
    loadImageLazy('GJ_GameSheet02-hd.png');
    loadImageLazy('ship_01-hd.png');
    var selCubeRaw = (window.MenuGarage && MenuGarage.getSelectedCube) ? MenuGarage.getSelectedCube() : 0;
    if (selCubeRaw === 26) loadImageLazy('player_154.png');
    else _loadSelectedIconSheet('player_', selCubeRaw, 27, '_001.png');
    var gSt = (window.MenuGarage && MenuGarage.getState) ? MenuGarage.getState() : null;
    var sb = (gSt && gSt.selByTab) ? gSt.selByTab : [];
    _loadSelectedIconSheet('ship_', sb[1] || 0, 7, '_001.png', 'ship_01-hd.png');
    _loadSelectedIconSheet('player_ball_', sb[2] || 0, 5, '_001.png');
    _loadSelectedIconSheet('bird_', sb[3] || 0, 7, '_001.png');
    _loadSelectedIconSheet('dart_', sb[4] || 0, 5, '_001.png');
    _loadSelectedIconSheet('robot_', sb[5] || 0, 5, '_01_001.png');
    _loadSelectedIconSheet('spider_', sb[6] || 0, 3, '_01_001.png');
    _loadSelectedIconSheet('swing_', sb[7] || 0, 1, '_001.png');
    if (idx >= 18) {
      loadImageLazy('PixelSheet_01-hd.png');
      loadImageLazy('FireSheet_01-hd.png');
      loadImageLazy('GJ_ParticleSheet-hd.png');
    }
    if (LVL_BG_TEX[idx]) loadImageLazy(LVL_BG_TEX[idx]);
    if (LVL_GND_TEX[idx]) loadImageLazy(LVL_GND_TEX[idx]);
  }

  var _spriteRectCache = {};
  function getSpriteRect(name) {
    if (!name) return null;
    if (menuAtlas[name]) return menuAtlas[name];
    if (atlas[name]) {
      var r0 = atlas[name];
      r0.sheet = r0.sheet || 'GJ_GameSheet-hd.png';
      return r0;
    }
    if (_spriteRectCache.hasOwnProperty(name)) return _spriteRectCache[name];

    /* Fuzzy match: case-insensitive substring (ket qua + miss deu duoc cache O(1)) */
    var lower = name.toLowerCase();
    var k;
    for (k in menuAtlas) {
      if (menuAtlas.hasOwnProperty(k)) {
        if (k.toLowerCase().indexOf(lower) !== -1) {
          _spriteRectCache[name] = menuAtlas[k];
          return menuAtlas[k];
        }
      }
    }
    for (k in atlas) {
      if (atlas.hasOwnProperty(k)) {
        if (k.toLowerCase().indexOf(lower) !== -1) {
          var r2 = atlas[k];
          r2.sheet = r2.sheet || 'GJ_GameSheet-hd.png';
          _spriteRectCache[name] = r2;
          return r2;
        }
      }
    }
    _spriteRectCache[name] = null;
    return null;
  }

  function sheetFor(rect) {
    var name = (rect && rect.sheet) ? rect.sheet : 'GJ_GameSheet-hd.png';
    var img = (rect && rect.sheet) ? (sheets[rect.sheet] || loadImageLazy(rect.sheet)) : mainSheet;
    if (img && img._sheetScale === undefined && img.naturalWidth > 0) {
      _applySheetScale(name, img);
    }
    return img;
  }

  /* Draw a sprite frame to canvas context */
  function drawSprite(ctx, name, dx, dy, dw, dh, flipX) {
    if (!ctx) return false;
    var r = getSpriteRect(name);
    if (!r) return false;
    var destW = dw || r.w;
    var destH = dh || r.h;

    var spCv = _spCvCache[name];
    /* Khong bao gio keo gian cache nho len kich thuoc lon hon (so sanh theo kich thuoc logic _logW/_logH de qScale <= 1 van dung duoc cache!) */
    if (spCv && (destW > (spCv._logW || spCv.width) * 1.12 || destH > (spCv._logH || spCv.height) * 1.12)) {
      spCv = null;
    }
    if (!spCv) {
      var img = sheetFor(r);
      if (!img) return false;
      if (img.complete === false) return false;
      var nw = img.naturalWidth || img.width || 0;
      var nh = img.naturalHeight || img.height || 0;
      if (nw <= 0 || nh <= 0) return false;
      var ss = img._sheetScale || 1;
      var sx = Math.max(0, Math.min(nw - 1, r.x * ss));
      var sy = Math.max(0, Math.min(nh - 1, r.y * ss));
      var sw = Math.max(1, Math.min(nw - sx, (r.rot ? r.h : r.w) * ss));
      var sh = Math.max(1, Math.min(nh - sy, (r.rot ? r.w : r.h) * ss));
      var isLDM = !!(window.Renderer && Renderer.isLowDetail && Renderer.isLowDetail());
      var isExLDM = isLDM && !!(window.MenuPause && MenuPause.getOption && MenuPause.getOption('extraLDM'));
      var qScale = isLDM ? (isExLDM ? 0.4 : 0.5) : ((window.Renderer && Renderer.getTextureQuality && Renderer.getTextureQuality() !== 'low') ? 2 : 1);
      var cw = Math.min(isLDM ? 80 : 256, Math.max(1, Math.round(destW * qScale)));
      var ch = Math.min(isLDM ? 80 : 256, Math.max(1, Math.round(destH * qScale)));
      if (!_spCvCache[name] && _spCvCount < 180 && destW >= 5 && destH >= 5 && destW <= 128 && destH <= 128 && (_spCvPixels + cw * ch) <= 750000) {
        _spCvPixels += cw * ch;
        try {
          var oc = document.createElement('canvas');
          oc.width = cw;
          oc.height = ch;
          oc._logW = destW;
          oc._logH = destH;
          var octx = oc.getContext('2d');
          if (octx) {
            if (octx.imageSmoothingEnabled !== undefined) octx.imageSmoothingEnabled = (qScale > 1);
            if (r.rot) {
              octx.translate(cw / 2, ch / 2);
              octx.rotate(-Math.PI / 2);
              octx.drawImage(img, sx, sy, sw, sh, -ch / 2, -cw / 2, ch, cw);
            } else {
              octx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
            }
            spCv = oc;
            _spCvCache[name] = spCv;
            _spCvCount++;
          }
        } catch (eBake) {}
      }
      if (!spCv) {
        try {
          if (r.rot || flipX) {
            ctx.save();
            ctx.translate(Math.round(dx + destW / 2), Math.round(dy + destH / 2));
            if (flipX) ctx.scale(-1, 1);
            if (r.rot) {
              ctx.rotate(-Math.PI / 2);
              ctx.drawImage(img, sx, sy, sw, sh, Math.round(-destH / 2), Math.round(-destW / 2), Math.round(destH), Math.round(destW));
            } else {
              ctx.drawImage(img, sx, sy, sw, sh, Math.round(-destW / 2), Math.round(-destH / 2), Math.round(destW), Math.round(destH));
            }
            ctx.restore();
          } else {
            ctx.drawImage(img, sx, sy, sw, sh, Math.round(dx), Math.round(dy), Math.round(destW), Math.round(destH));
          }
          return true;
        } catch (e0) {
          return false;
        }
      }
    }

    try {
      if (flipX) {
        ctx.save();
        ctx.translate(Math.round(dx + destW), Math.round(dy));
        ctx.scale(-1, 1);
        ctx.drawImage(spCv, 0, 0, Math.round(destW), Math.round(destH));
        ctx.restore();
      } else {
        ctx.drawImage(spCv, Math.round(dx), Math.round(dy), Math.round(destW), Math.round(destH));
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function drawSpriteScaled(ctx, name, dx, dy, dw, dh) {
    return drawSprite(ctx, name, dx, dy, dw, dh);
  }

  /* Ve 9-slice (CCScale9Sprite) giu nguyen 4 goc khong bi meo */
  function draw9Slice(ctx, name, dx, dy, dw, dh, cs, cd) {
    if (!ctx) return false;
    var r = getSpriteRect(name);
    if (!r) return false;
    var img = sheetFor(r);
    if (!img || img.complete === false || (img.naturalWidth !== undefined && img.naturalWidth === 0)) {
      return false;
    }
    var nw = img.naturalWidth || img.width || 0;
    var nh = img.naturalHeight || img.height || 0;
    if (nw <= 0 || nh <= 0) return false;
    var ss = img._sheetScale || 1;
    var rx = Math.max(0, Math.min(nw - 1, r.x * ss));
    var ry = Math.max(0, Math.min(nh - 1, r.y * ss));
    var sw = Math.max(1, Math.min(nw - rx, r.w * ss));
    var sh = Math.max(1, Math.min(nh - ry, r.h * ss));
    var s = (cs ? cs * ss : Math.floor(Math.min(sw, sh) * 0.25));
    var d = cd || Math.min(Math.floor(dw * 0.25), Math.floor(dh * 0.25));
    try {
      /* 4 goc */
      ctx.drawImage(img, rx, ry, s, s, dx, dy, d, d);
      ctx.drawImage(img, rx + sw - s, ry, s, s, dx + dw - d, dy, d, d);
      ctx.drawImage(img, rx, ry + sh - s, s, s, dx, dy + dh - d, d, d);
      ctx.drawImage(img, rx + sw - s, ry + sh - s, s, s, dx + dw - d, dy + dh - d, d, d);
      /* 4 canh */
      ctx.drawImage(img, rx + s, ry, sw - 2 * s, s, dx + d, dy, dw - 2 * d, d);
      ctx.drawImage(img, rx + s, ry + sh - s, sw - 2 * s, s, dx + d, dy + dh - d, dw - 2 * d, d);
      ctx.drawImage(img, rx, ry + s, s, sh - 2 * s, dx, dy + d, d, dh - 2 * d);
      ctx.drawImage(img, rx + sw - s, ry + s, s, sh - 2 * s, dx + dw - d, dy + d, d, dh - 2 * d);
      /* Ruot giua */
      ctx.drawImage(img, rx + s, ry + s, sw - 2 * s, sh - 2 * s, dx + d, dy + d, dw - 2 * d, dh - 2 * d);
      return true;
    } catch (e) {
      return drawSprite(ctx, name, dx, dy, dw, dh);
    }
  }

  /* Bitmap Font (bigFont.fnt & goldFont.fnt tu reference/geometry-dash/assets) */
  var BM_FONTS = {"bigFont.png":{"capH":29,"centerY":18.5,"chars":{"32":[498,128,0,0,0,33,15],"33":[338,39,18,29,0,5,12],"34":[385,128,20,15,0,1,14],"35":[230,128,30,18,0,5,23],"36":[115,2,28,34,0,1,21],"37":[194,2,33,30,0,4,27],"38":[407,2,30,29,0,4,23],"39":[407,128,13,15,0,1,7],"40":[79,2,16,35,0,1,10],"41":[97,2,16,35,0,1,10],"42":[323,128,17,16,0,0,11],"43":[162,128,22,22,0,9,16],"44":[342,128,14,16,0,20,8],"45":[446,128,19,13,0,14,13],"46":[467,128,13,13,0,21,7],"47":[289,2,19,30,0,4,13],"48":[209,39,27,29,0,4,21],"49":[413,70,23,28,0,5,17],"50":[93,39,27,29,0,4,21],"51":[122,39,27,29,0,4,21],"52":[439,39,30,28,0,5,23],"53":[238,39,26,29,0,4,20],"54":[151,39,27,29,0,4,21],"55":[273,70,27,28,0,5,21],"56":[266,39,26,29,0,4,19],"57":[180,39,27,29,0,5,21],"58":[146,128,14,26,0,8,8],"59":[358,39,14,29,0,7,8],"60":[186,128,20,21,0,10,14],"61":[262,128,18,17,0,12,12],"62":[208,128,20,21,0,10,14],"63":[261,2,26,30,0,4,20],"64":[160,2,32,33,0,2,26],"65":[343,2,30,29,0,4,24],"66":[95,70,28,28,0,5,22],"67":[439,2,29,29,0,5,23],"68":[125,70,28,28,0,5,21],"69":[302,70,26,28,0,5,20],"70":[330,70,26,28,0,5,20],"71":[470,2,29,29,0,4,23],"72":[407,39,30,28,0,5,23],"73":[438,70,18,28,0,5,12],"74":[294,39,21,29,0,5,15],"75":[155,70,28,28,0,5,22],"76":[386,70,25,28,0,5,19],"77":[374,39,31,28,0,5,25],"78":[215,70,27,28,0,5,21],"79":[375,2,30,29,0,5,23],"80":[471,39,29,28,0,5,22],"81":[229,2,30,30,0,5,23],"82":[2,70,29,28,0,5,22],"83":[33,39,28,29,0,5,21],"84":[185,70,28,28,0,5,22],"85":[63,39,28,29,0,5,22],"86":[33,70,29,28,0,5,23],"87":[310,2,31,29,0,4,25],"88":[2,39,29,29,0,4,23],"89":[64,70,29,28,0,5,23],"90":[358,70,26,28,0,5,20],"91":[22,2,17,35,0,1,11],"92":[317,39,19,29,0,5,13],"93":[2,2,18,35,0,1,11],"94":[301,128,20,16,0,0,13],"95":[422,128,22,13,0,25,16],"96":[482,128,14,12,0,-1,7],"97":[62,100,27,26,0,7,21],"98":[403,100,25,26,0,7,19],"99":[207,100,26,26,0,7,20],"100":[430,100,25,26,0,7,19],"101":[2,128,24,26,0,7,18],"102":[28,128,24,26,0,7,18],"103":[235,100,26,26,0,7,20],"104":[91,100,27,26,0,7,21],"105":[127,128,17,26,0,7,10],"106":[105,128,20,26,0,7,13],"107":[263,100,26,26,0,7,20],"108":[80,128,23,26,0,7,17],"109":[2,100,28,26,0,7,22],"110":[457,100,25,26,0,7,19],"111":[120,100,27,26,0,7,21],"112":[291,100,26,26,0,7,20],"113":[244,70,27,28,0,7,21],"114":[319,100,26,26,0,7,20],"115":[458,70,25,27,0,7,19],"116":[484,100,25,26,0,7,19],"117":[347,100,26,26,0,7,20],"118":[149,100,27,26,0,7,20],"119":[32,100,28,26,0,7,22],"120":[178,100,27,26,0,7,20],"121":[375,100,26,26,0,7,20],"122":[54,128,24,26,0,7,18],"123":[41,2,17,35,0,1,10],"124":[145,2,13,34,0,2,6],"125":[60,2,17,35,0,1,10],"126":[358,128,25,15,0,1,18],"8226":[282,128,17,17,0,12,11]},"kern":{"47,47":-3,"65,67":-1,"65,71":-1,"65,79":-1,"65,81":-1,"65,84":-4,"65,85":-1,"65,86":-4,"65,87":-2,"65,89":-5,"65,99":-1,"65,103":-1,"65,111":-1,"65,113":-1,"65,116":-3,"65,117":-1,"65,118":-3,"65,119":-2,"65,121":-4,"66,74":-1,"66,84":-1,"66,86":-1,"66,88":-1,"66,89":-1,"66,105":1,"66,106":-1,"67,65":-1,"67,74":-2,"67,84":-1,"67,86":-1,"67,87":-1,"67,88":-2,"67,89":-2,"67,90":-1,"67,97":-1,"67,106":-2,"67,120":-1,"67,121":-1,"68,65":-2,"68,74":-2,"68,84":-2,"68,86":-1,"68,87":-1,"68,88":-2,"68,89":-2,"68,90":-1,"68,97":-1,"68,106":-2,"68,120":-1,"68,121":-1,"69,67":-1,"69,71":-1,"69,79":-1,"69,81":-1,"70,65":-3,"70,67":-1,"70,71":-1,"70,74":-3,"70,77":-1,"70,79":-1,"70,81":-1,"70,83":-1,"70,89":-1,"70,97":-4,"70,99":-2,"70,103":-2,"70,106":-3,"70,109":-2,"70,111":-2,"70,113":-2,"70,115":-1,"70,116":-1,"70,121":-1,"71,84":-1,"71,86":-1,"71,89":-2,"72,66":1,"72,68":1,"72,69":1,"72,70":1,"72,72":1,"72,73":1,"72,75":1,"72,76":1,"72,78":1,"72,80":1,"72,82":1,"72,98":1,"72,100":1,"72,101":1,"72,102":1,"72,104":1,"72,105":1,"72,107":1,"72,108":1,"72,109":1,"72,110":1,"72,112":1,"72,114":1,"72,117":1,"73,66":1,"73,68":1,"73,69":1,"73,70":1,"73,72":1,"73,73":1,"73,75":1,"73,76":1,"73,78":1,"73,80":1,"73,82":1,"73,98":1,"73,100":1,"73,101":1,"73,102":1,"73,104":1,"73,105":1,"73,107":1,"73,108":1,"73,110":1,"73,112":1,"73,114":1,"74,65":-2,"74,74":-3,"74,97":-2,"74,106":-2,"75,67":-1,"75,71":-1,"75,79":-1,"75,81":-1,"75,84":-1,"75,85":-1,"75,86":-1,"75,89":-1,"75,99":-1,"75,103":-1,"75,111":-1,"75,113":-1,"75,116":-1,"75,117":-1,"75,118":-1,"75,119":-1,"75,121":-1,"76,65":-1,"76,67":-2,"76,71":-2,"76,74":-1,"76,79":-2,"76,81":-2,"76,84":-4,"76,85":-2,"76,86":-5,"76,87":-2,"76,88":-1,"76,89":-6,"76,97":-1,"76,99":-1,"76,103":-1,"76,111":-1,"76,113":-1,"76,116":-4,"76,117":-1,"76,118":-4,"76,119":-2,"76,120":-1,"76,121":-5,"77,84":-2,"77,86":-2,"77,87":-1,"77,89":-2,"77,116":-1,"77,118":-1,"77,119":-1,"77,121":-1,"78,66":1,"78,68":1,"78,69":1,"78,70":1,"78,72":1,"78,73":1,"78,75":1,"78,76":1,"78,77":1,"78,78":1,"78,80":1,"78,82":1,"78,98":1,"78,100":1,"78,101":1,"78,102":1,"78,104":1,"78,105":1,"78,107":1,"78,108":1,"78,109":1,"78,110":1,"78,112":1,"78,114":1,"78,117":1,"79,65":-1,"79,74":-2,"79,84":-1,"79,86":-1,"79,88":-2,"79,89":-2,"79,90":-1,"79,97":-1,"79,106":-2,"79,120":-1,"79,121":-1,"80,65":-3,"80,74":-3,"80,77":-1,"80,84":-1,"80,86":-1,"80,87":-1,"80,88":-1,"80,89":-2,"80,90":-1,"80,97":-3,"80,106":-3,"80,109":-1,"80,116":-1,"80,118":-1,"80,121":-1,"81,65":-1,"81,74":-2,"81,84":-1,"81,86":-1,"81,88":-1,"81,89":-2,"81,90":-1,"81,97":-1,"81,100":1,"81,104":1,"81,105":1,"81,106":-1,"81,107":1,"81,120":-1,"81,121":-1,"82,84":-1,"82,86":-1,"82,89":-1,"83,65":-1,"83,74":-1,"83,97":-1,"83,106":-1,"84,65":-5,"84,67":-1,"84,71":-1,"84,74":-3,"84,77":-1,"84,79":-1,"84,81":-1,"84,83":-1,"84,84":-1,"84,89":-1,"84,97":-5,"84,99":-2,"84,103":-2,"84,106":-3,"84,108":-1,"84,109":-2,"84,110":-1,"84,111":-2,"84,113":-2,"84,115":-2,"84,116":-1,"84,117":-1,"84,118":-1,"84,121":-1,"85,65":-1,"85,74":-2,"85,97":-1,"85,104":1,"85,105":1,"85,106":-2,"86,65":-4,"86,67":-1,"86,71":-1,"86,74":-3,"86,77":-1,"86,79":-1,"86,81":-1,"86,83":-1,"86,97":-4,"86,99":-2,"86,103":-2,"86,106":-3,"86,109":-2,"86,111":-2,"86,113":-2,"86,115":-1,"86,116":-1,"87,65":-2,"87,74":-2,"87,97":-2,"87,106":-2,"88,67":-2,"88,71":-2,"88,79":-2,"88,81":-2,"88,99":-1,"88,103":-1,"88,111":-1,"88,113":-1,"88,116":-2,"88,117":-1,"88,118":-1,"88,119":-1,"88,121":-1,"89,65":-5,"89,67":-2,"89,71":-2,"89,74":-3,"89,77":-2,"89,79":-2,"89,81":-2,"89,83":-1,"89,84":-1,"89,97":-5,"89,98":-1,"89,99":-2,"89,100":-1,"89,101":-1,"89,102":-1,"89,103":-3,"89,104":-1,"89,105":-1,"89,106":-3,"89,107":-1,"89,108":-1,"89,109":-2,"89,110":-1,"89,111":-3,"89,112":-1,"89,113":-2,"89,114":-1,"89,115":-2,"89,116":-1,"89,117":-1,"89,118":-1,"89,119":-1,"89,120":-1,"89,121":-1,"89,122":-1,"90,67":-1,"90,71":-1,"90,79":-1,"90,81":-1,"92,92":-3,"97,99":-1,"97,103":-1,"97,111":-1,"97,113":-1,"97,116":-3,"97,117":-1,"97,118":-4,"97,119":-2,"97,121":-5,"98,120":-1,"98,121":-1,"99,97":-1,"99,106":-1,"99,116":-1,"99,118":-1,"99,120":-1,"99,121":-1,"100,97":-1,"100,106":-2,"100,116":-1,"100,118":-1,"100,120":-2,"100,121":-2,"100,122":-1,"101,99":-1,"101,103":-1,"101,111":-1,"101,113":-1,"102,97":-3,"102,99":-1,"102,103":-1,"102,106":-3,"102,109":-1,"102,111":-1,"102,113":-1,"103,121":-1,"104,98":1,"104,100":1,"104,101":1,"104,102":1,"104,104":1,"104,105":1,"104,107":1,"104,108":1,"104,109":1,"104,110":1,"104,112":1,"104,114":1,"104,117":1,"105,98":1,"105,100":1,"105,101":1,"105,102":1,"105,104":1,"105,105":1,"105,107":1,"105,108":1,"105,110":1,"105,112":1,"105,114":1,"105,117":1,"106,97":-1,"106,106":-2,"107,99":-1,"107,103":-1,"107,111":-1,"107,113":-1,"108,99":-1,"108,103":-1,"108,111":-1,"108,113":-1,"108,116":-4,"108,117":-1,"108,118":-4,"108,119":-2,"108,120":-1,"108,121":-5,"109,116":-1,"109,118":-1,"109,119":-1,"109,121":-2,"110,98":1,"110,100":1,"110,101":1,"110,102":1,"110,104":1,"110,105":1,"110,107":1,"110,108":1,"110,110":1,"110,112":1,"110,114":1,"110,117":1,"111,97":-1,"111,106":-2,"111,116":-1,"111,118":-1,"111,120":-2,"111,121":-2,"112,97":-3,"112,106":-3,"112,116":-1,"112,118":-1,"112,120":-1,"112,121":-1,"113,97":-1,"113,106":-1,"113,116":-1,"113,118":-1,"113,120":-1,"113,121":-2,"114,121":-1,"115,97":-1,"115,106":-1,"116,97":-4,"116,99":-1,"116,103":-1,"116,106":-3,"116,109":-1,"116,111":-1,"116,113":-1,"117,97":-1,"117,98":1,"117,100":1,"117,101":1,"117,102":1,"117,104":1,"117,105":1,"117,106":-1,"117,107":1,"117,108":1,"117,110":1,"117,112":1,"117,114":1,"118,97":-4,"118,99":-1,"118,103":-1,"118,106":-2,"118,109":-1,"118,111":-1,"118,113":-1,"119,97":-1,"119,106":-1,"120,99":-1,"120,103":-1,"120,111":-1,"120,113":-1,"121,97":-4,"121,99":-1,"121,103":-1,"121,106":-3,"121,109":-1,"121,111":-1,"121,113":-1,"121,115":-1}},"goldFont.png":{"capH":24,"centerY":16.0,"chars":{"32":[123,203,0,0,0,28,11],"33":[37,57,16,25,0,4,9],"34":[23,203,18,14,-1,1,10],"35":[138,180,25,17,-1,3,17],"36":[127,1,24,28,-1,2,16],"37":[191,1,28,25,-1,4,20],"38":[27,83,25,24,0,4,18],"39":[42,203,13,14,-1,1,5],"40":[35,1,15,29,-1,1,8],"41":[51,1,15,29,-1,1,8],"42":[217,180,15,15,0,1,8],"43":[79,180,20,20,-1,7,12],"44":[233,180,13,15,-1,15,6],"45":[91,203,17,12,-1,11,10],"46":[56,203,13,13,-1,15,5],"47":[1,57,17,25,0,4,10],"48":[174,31,23,25,-1,3,16],"49":[168,108,20,24,-1,4,12],"50":[97,108,23,24,-1,4,16],"51":[78,31,23,25,-1,3,15],"52":[1,83,25,24,-1,4,18],"53":[102,31,23,25,-1,3,15],"54":[126,31,23,25,0,3,16],"55":[121,108,23,24,-1,4,15],"56":[222,31,22,25,0,3,15],"57":[150,31,23,25,-1,3,16],"58":[96,133,13,23,-1,5,6],"59":[226,108,13,24,-1,6,6],"60":[100,180,18,19,-1,7,10],"61":[200,180,16,15,-1,10,9],"62":[119,180,18,19,-1,7,10],"63":[198,31,23,25,-1,4,15],"64":[99,1,27,28,-1,2,19],"65":[108,57,25,24,-1,4,18],"66":[53,83,24,24,-1,4,16],"67":[220,1,25,25,-1,3,17],"68":[78,83,24,24,-1,4,16],"69":[228,83,23,24,-1,4,15],"70":[1,108,23,24,-1,4,15],"71":[1,31,25,25,-1,3,17],"72":[134,57,25,24,-1,4,17],"73":[209,108,16,24,-1,4,9],"74":[189,108,19,24,-1,4,11],"75":[103,83,24,24,-1,4,17],"76":[145,108,22,24,-1,4,14],"77":[54,57,26,24,-1,4,19],"78":[25,108,23,24,-1,4,16],"79":[27,31,25,25,-1,3,18],"80":[128,83,24,24,-1,4,17],"81":[165,1,25,26,-1,3,18],"82":[153,83,24,24,-1,4,17],"83":[53,31,24,25,-1,3,16],"84":[178,83,24,24,-1,4,16],"85":[203,83,24,24,-1,4,17],"86":[160,57,25,24,-1,4,17],"87":[81,57,26,24,0,4,19],"88":[186,57,25,24,-1,4,17],"89":[212,57,25,24,-1,4,17],"90":[49,108,23,24,-1,4,15],"91":[1,1,16,29,0,1,8],"92":[19,57,17,25,0,3,10],"93":[18,1,16,29,0,1,8],"94":[181,180,18,15,-1,0,10],"95":[70,203,20,12,-1,20,12],"96":[109,203,13,12,0,0,6],"97":[160,133,23,22,-1,6,16],"98":[25,157,22,22,-1,6,14],"99":[1,133,23,23,-1,5,15],"100":[48,157,22,22,-1,6,14],"101":[186,157,21,22,-1,6,13],"102":[208,157,21,22,-1,6,13],"103":[25,133,23,23,-1,5,15],"104":[184,133,23,22,-1,6,15],"105":[63,180,15,22,-1,6,8],"106":[44,180,18,22,-1,6,10],"107":[71,157,22,22,-1,6,15],"108":[23,180,20,22,0,6,13],"109":[110,133,24,22,-1,6,17],"110":[230,157,21,22,-1,6,14],"111":[49,133,23,23,-1,5,15],"112":[94,157,22,22,-1,6,15],"113":[73,108,23,24,-1,5,15],"114":[117,157,22,22,-1,6,15],"115":[73,133,22,23,-1,5,14],"116":[140,157,22,22,-1,6,14],"117":[163,157,22,22,-1,6,15],"118":[208,133,23,22,-1,6,15],"119":[135,133,24,22,0,6,17],"120":[232,133,23,22,-1,6,15],"121":[1,157,23,22,-1,6,15],"122":[1,180,21,22,-1,6,13],"123":[67,1,15,29,-1,1,8],"124":[152,1,12,28,0,2,5],"125":[83,1,15,29,-1,1,8],"126":[1,203,21,14,-1,1,14],"8226":[164,180,16,16,-1,9,8]},"kern":{"47,47":-2,"65,67":-1,"65,71":-1,"65,79":-1,"65,81":-1,"65,84":-3,"65,85":-1,"65,86":-3,"65,87":-2,"65,89":-4,"65,99":-1,"65,103":-1,"65,111":-1,"65,113":-1,"65,116":-3,"65,117":-1,"65,118":-3,"65,119":-1,"65,121":-3,"66,74":-1,"66,84":-1,"66,86":-1,"66,88":-1,"66,89":-1,"66,106":-1,"67,65":-1,"67,74":-2,"67,84":-1,"67,86":-1,"67,87":-1,"67,88":-1,"67,89":-1,"67,90":-1,"67,97":-1,"67,106":-2,"67,120":-1,"67,121":-1,"68,65":-1,"68,74":-2,"68,84":-1,"68,86":-1,"68,87":-1,"68,88":-2,"68,89":-2,"68,90":-1,"68,97":-1,"68,106":-2,"68,120":-1,"68,121":-1,"69,67":-1,"69,71":-1,"69,79":-1,"69,81":-1,"70,65":-3,"70,67":-1,"70,71":-1,"70,74":-2,"70,77":-1,"70,79":-1,"70,81":-1,"70,83":-1,"70,89":-1,"70,97":-3,"70,99":-1,"70,103":-1,"70,106":-2,"70,109":-1,"70,111":-1,"70,113":-1,"70,115":-1,"70,116":-1,"71,84":-1,"71,86":-1,"71,89":-1,"72,66":1,"72,68":1,"72,69":1,"72,70":1,"72,72":1,"72,73":1,"72,75":1,"72,76":1,"72,78":1,"72,80":1,"72,82":1,"72,98":1,"72,100":1,"72,101":1,"72,102":1,"72,104":1,"72,105":1,"72,107":1,"72,108":1,"72,109":1,"72,110":1,"72,112":1,"72,114":1,"72,117":1,"73,66":1,"73,68":1,"73,69":1,"73,70":1,"73,72":1,"73,73":1,"73,75":1,"73,76":1,"73,78":1,"73,80":1,"73,82":1,"73,98":1,"73,100":1,"73,101":1,"73,102":1,"73,104":1,"73,105":1,"73,107":1,"73,108":1,"73,110":1,"73,112":1,"73,114":1,"74,65":-1,"74,74":-2,"74,97":-1,"74,106":-2,"75,67":-1,"75,71":-1,"75,79":-1,"75,81":-1,"75,84":-1,"75,85":-1,"75,86":-1,"75,89":-1,"75,99":-1,"75,103":-1,"75,111":-1,"75,113":-1,"75,116":-1,"75,117":-1,"75,118":-1,"75,119":-1,"75,121":-1,"76,65":-1,"76,67":-1,"76,71":-1,"76,74":-1,"76,79":-1,"76,81":-1,"76,84":-3,"76,85":-1,"76,86":-4,"76,87":-2,"76,88":-1,"76,89":-4,"76,97":-1,"76,99":-1,"76,103":-1,"76,111":-1,"76,113":-1,"76,116":-3,"76,117":-1,"76,118":-3,"76,119":-1,"76,120":-1,"76,121":-4,"77,84":-1,"77,86":-1,"77,87":-1,"77,89":-2,"77,116":-1,"77,118":-1,"77,119":-1,"77,121":-1,"78,66":1,"78,68":1,"78,69":1,"78,70":1,"78,72":1,"78,73":1,"78,75":1,"78,76":1,"78,78":1,"78,80":1,"78,82":1,"78,98":1,"78,100":1,"78,101":1,"78,102":1,"78,104":1,"78,105":1,"78,107":1,"78,108":1,"78,109":1,"78,110":1,"78,112":1,"78,114":1,"78,117":1,"79,65":-1,"79,74":-2,"79,84":-1,"79,86":-1,"79,88":-1,"79,89":-1,"79,90":-1,"79,97":-1,"79,106":-2,"79,120":-1,"79,121":-1,"80,65":-2,"80,74":-2,"80,77":-1,"80,84":-1,"80,86":-1,"80,87":-1,"80,88":-1,"80,89":-1,"80,90":-1,"80,97":-3,"80,106":-2,"80,109":-1,"80,116":-1,"80,121":-1,"81,65":-1,"81,74":-1,"81,84":-1,"81,86":-1,"81,88":-1,"81,89":-1,"81,90":-1,"81,97":-1,"81,104":1,"81,105":1,"81,106":-1,"81,107":1,"81,120":-1,"81,121":-1,"82,84":-1,"82,86":-1,"82,89":-1,"83,65":-1,"83,74":-1,"83,97":-1,"83,106":-1,"84,65":-4,"84,67":-1,"84,71":-1,"84,74":-2,"84,77":-1,"84,79":-1,"84,81":-1,"84,83":-1,"84,89":-1,"84,97":-4,"84,99":-2,"84,103":-2,"84,106":-2,"84,108":-1,"84,109":-1,"84,110":-1,"84,111":-2,"84,113":-2,"84,115":-1,"84,116":-1,"84,117":-1,"84,118":-1,"84,121":-1,"85,65":-1,"85,74":-1,"85,97":-1,"85,106":-1,"86,65":-3,"86,67":-1,"86,71":-1,"86,74":-2,"86,77":-1,"86,79":-1,"86,81":-1,"86,83":-1,"86,97":-3,"86,99":-1,"86,103":-1,"86,106":-2,"86,109":-1,"86,111":-1,"86,113":-1,"86,115":-1,"86,116":-1,"87,65":-1,"87,74":-1,"87,97":-1,"87,106":-1,"88,67":-1,"88,71":-1,"88,79":-1,"88,81":-1,"88,99":-1,"88,103":-1,"88,111":-1,"88,113":-1,"88,116":-1,"88,117":-1,"88,118":-1,"88,119":-1,"88,121":-1,"89,65":-4,"89,67":-1,"89,71":-1,"89,74":-2,"89,77":-1,"89,79":-1,"89,81":-1,"89,83":-1,"89,97":-4,"89,98":-1,"89,99":-2,"89,100":-1,"89,101":-1,"89,102":-1,"89,103":-2,"89,104":-1,"89,105":-1,"89,106":-2,"89,107":-1,"89,108":-1,"89,109":-2,"89,110":-1,"89,111":-2,"89,112":-1,"89,113":-2,"89,114":-1,"89,115":-1,"89,116":-1,"89,117":-1,"89,118":-1,"89,119":-1,"89,120":-1,"89,121":-1,"89,122":-1,"90,67":-1,"90,71":-1,"90,79":-1,"90,81":-1,"92,92":-2,"97,99":-1,"97,103":-1,"97,111":-1,"97,113":-1,"97,116":-3,"97,117":-1,"97,118":-3,"97,119":-1,"97,121":-3,"98,120":-1,"98,121":-1,"99,97":-1,"99,106":-1,"99,116":-1,"99,118":-1,"99,120":-1,"99,121":-1,"100,97":-1,"100,106":-1,"100,116":-1,"100,118":-1,"100,120":-1,"100,121":-1,"100,122":-1,"101,99":-1,"101,103":-1,"101,113":-1,"102,97":-2,"102,99":-1,"102,103":-1,"102,106":-2,"102,109":-1,"102,111":-1,"102,113":-1,"103,121":-1,"104,98":1,"104,100":1,"104,101":1,"104,102":1,"104,104":1,"104,105":1,"104,107":1,"104,108":1,"104,110":1,"104,112":1,"104,114":1,"104,117":1,"105,98":1,"105,100":1,"105,101":1,"105,102":1,"105,104":1,"105,105":1,"105,107":1,"105,108":1,"105,110":1,"105,112":1,"105,114":1,"106,97":-1,"106,106":-1,"107,99":-1,"107,103":-1,"107,111":-1,"107,113":-1,"108,99":-1,"108,103":-1,"108,111":-1,"108,113":-1,"108,116":-3,"108,117":-1,"108,118":-3,"108,119":-1,"108,121":-4,"109,116":-1,"109,118":-1,"109,119":-1,"109,121":-1,"110,98":1,"110,100":1,"110,101":1,"110,102":1,"110,104":1,"110,105":1,"110,107":1,"110,108":1,"110,110":1,"110,112":1,"110,114":1,"110,117":1,"111,97":-1,"111,106":-1,"111,116":-1,"111,118":-1,"111,120":-1,"111,121":-1,"112,97":-2,"112,106":-2,"112,116":-1,"112,118":-1,"112,120":-1,"112,121":-1,"113,97":-1,"113,106":-1,"113,116":-1,"113,118":-1,"113,120":-1,"113,121":-1,"114,121":-1,"115,97":-1,"115,106":-1,"116,97":-3,"116,99":-1,"116,103":-1,"116,106":-2,"116,109":-1,"116,111":-1,"116,113":-1,"117,97":-1,"117,98":1,"117,100":1,"117,101":1,"117,102":1,"117,104":1,"117,105":1,"117,106":-1,"117,107":1,"117,108":1,"117,110":1,"117,112":1,"117,114":1,"118,97":-3,"118,99":-1,"118,103":-1,"118,106":-2,"118,109":-1,"118,111":-1,"118,113":-1,"119,97":-1,"119,106":-1,"120,99":-1,"120,103":-1,"120,111":-1,"120,113":-1,"121,97":-3,"121,99":-1,"121,103":-1,"121,106":-2,"121,109":-1,"121,111":-1,"121,113":-1,"121,115":-1}},"chatFont.png":{"capH":13,"centerY":8.1,"chars":{"41":[2,2,5,17,1,1,5],"40":[9,2,5,17,1,1,5],"124":[16,2,3,17,2,1,5],"64":[21,2,16,16,1,1,16],"81":[39,2,11,16,1,1,12],"36":[52,2,9,16,1,1,10],"106":[63,2,5,16,-1,2,5],"123":[70,2,5,15,1,3,7],"125":[77,2,5,15,1,3,7],"93":[84,2,5,15,1,3,5],"91":[91,2,5,15,1,3,5],"103":[98,2,10,14,1,5,9],"121":[110,2,9,14,0,5,8],"112":[2,21,9,14,1,5,9],"113":[13,21,9,14,1,5,9],"37":[24,21,17,13,1,2,17],"87":[43,21,15,13,0,2,15],"77":[60,21,11,13,1,2,13],"65":[73,21,11,13,0,2,10],"86":[86,21,11,13,0,2,10],"35":[99,21,11,13,1,2,12],"88":[112,21,10,13,0,2,10],"89":[2,37,10,13,0,2,9],"85":[14,37,10,13,1,2,11],"72":[26,37,10,13,1,2,11],"90":[38,37,10,13,0,2,9],"52":[50,37,10,13,1,3,10],"78":[62,37,10,13,1,2,11],"56":[74,37,9,13,1,2,10],"82":[85,37,9,13,1,2,10],"75":[96,37,9,13,1,2,10],"84":[107,37,9,13,0,2,8],"55":[2,52,9,13,1,3,10],"53":[13,52,9,13,1,3,10],"51":[24,52,8,13,1,3,10],"80":[34,52,8,13,1,2,9],"63":[44,52,8,13,1,2,8],"69":[54,52,8,13,1,2,9],"76":[64,52,8,13,1,2,8],"70":[74,52,7,13,1,2,8],"92":[83,52,7,13,1,2,7],"47":[92,52,6,13,1,2,7],"74":[100,52,5,13,0,2,6],"105":[107,52,3,13,1,2,5],"73":[112,52,3,13,1,2,4],"33":[117,52,3,13,1,2,5],"38":[2,67,13,12,1,3,12],"79":[17,67,11,12,1,3,12],"68":[30,67,10,12,1,3,11],"71":[42,67,9,12,1,3,11],"67":[53,67,9,12,1,3,10],"57":[64,67,9,12,1,4,10],"54":[75,67,9,12,1,3,10],"66":[86,67,9,12,1,3,10],"98":[97,67,9,12,1,3,9],"100":[108,67,9,12,1,3,9],"48":[2,81,9,12,1,3,10],"50":[13,81,9,12,1,3,10],"107":[24,81,8,12,1,3,8],"83":[34,81,8,12,1,3,9],"49":[44,81,8,12,2,3,10],"104":[54,81,7,12,1,3,9],"102":[63,81,7,12,0,3,6],"116":[72,81,7,12,0,3,6],"108":[81,81,5,12,1,3,5],"59":[88,81,4,12,0,5,4],"119":[94,81,13,10,0,5,12],"109":[109,81,13,10,1,5,14],"111":[2,95,9,10,1,5,9],"118":[13,95,9,10,0,5,8],"101":[24,95,9,10,1,5,9],"120":[35,95,8,10,0,5,8],"122":[45,95,8,10,0,5,8],"97":[55,95,8,10,1,5,8],"43":[65,95,8,10,1,4,10],"115":[75,95,7,10,1,5,7],"99":[84,95,7,10,1,5,8],"110":[93,95,7,10,1,5,9],"117":[102,95,7,10,1,5,9],"114":[111,95,6,10,1,5,6],"58":[119,95,2,10,1,5,4],"42":[2,107,8,8,1,2,8],"62":[12,107,8,8,1,5,10],"60":[22,107,8,8,1,5,10],"94":[32,107,7,8,1,2,9],"34":[41,107,6,6,1,2,7],"39":[49,107,3,6,1,2,4],"61":[54,107,8,5,1,7,10],"44":[64,107,4,5,0,12,3],"126":[70,107,8,4,0,6,8],"45":[80,107,6,4,1,8,6],"96":[88,107,4,4,2,2,8],"95":[94,107,9,3,0,13,8],"46":[105,107,2,2,1,13,4],"32":[109,107,0,0,4,35,4]},"kern":{"81,106":1,"81,89":-1,"81,90":-1,"81,84":-1,"91,106":1,"103,106":1,"112,92":-1,"37,72":-2,"87,113":-1,"87,47":-1,"87,100":-1,"87,111":-1,"87,101":-1,"87,115":-1,"87,99":-1,"87,44":-1,"87,46":-1,"65,86":-1,"65,89":-1,"65,84":-1,"65,63":-1,"65,92":-1,"65,42":-1,"86,64":-1,"86,103":-1,"86,113":-1,"86,65":-1,"86,47":-1,"86,100":-1,"86,111":-1,"86,101":-1,"86,122":-1,"86,97":-1,"86,115":-1,"86,99":-1,"86,44":-1,"86,46":-1,"89,64":-1,"89,81":-1,"89,103":-1,"89,121":-1,"89,112":-1,"89,113":-1,"89,65":-1,"89,47":-1,"89,79":-1,"89,71":-1,"89,67":-1,"89,100":-1,"89,116":-1,"89,59":-1,"89,119":-1,"89,109":-1,"89,111":-1,"89,118":-1,"89,101":-1,"89,120":-1,"89,122":-1,"89,97":-1,"89,115":-1,"89,99":-1,"89,110":-1,"89,117":-1,"89,114":-1,"89,58":-1,"89,44":-1,"89,46":-1,"85,109":-1,"75,99":-1,"84,64":-1,"84,81":-1,"84,103":-1,"84,121":-1,"84,112":-1,"84,113":-1,"84,65":-1,"84,47":-1,"84,79":-1,"84,71":-1,"84,67":-1,"84,100":-1,"84,116":-1,"84,119":-1,"84,109":-1,"84,111":-1,"84,118":-1,"84,101":-1,"84,120":-1,"84,122":-1,"84,97":-1,"84,115":-1,"84,99":-1,"84,110":-1,"84,117":-1,"84,114":-1,"84,58":-1,"84,62":-1,"84,44":-1,"84,46":-1,"80,65":-1,"80,47":-1,"80,44":-2,"80,46":-2,"76,87":-1,"76,86":-1,"76,89":-2,"76,84":-2,"76,63":-1,"76,92":-1,"76,118":-1,"76,42":-2,"70,65":-1,"70,47":-1,"70,44":-2,"70,46":-2,"92,86":-1,"92,89":-1,"92,84":-1,"47,103":-1,"47,113":-1,"47,65":-1,"47,100":-1,"47,111":-1,"47,101":-1,"47,97":-1,"47,99":-1,"38,35":-1,"38,84":-1,"79,89":-1,"79,84":-1,"68,89":-1,"68,84":-1,"98,92":-1,"83,99":-1,"104,92":-1,"102,92":1,"102,44":-1,"102,46":-1,"119,44":-1,"119,46":-1,"109,92":-1,"111,92":-1,"118,44":-1,"118,46":-1,"101,92":-1,"97,92":-1,"97,62":-1,"110,92":-1,"114,44":-1,"114,46":-1,"32,62":-1}}};

  function measureBMText(fontSheet, str, size) {
    var f = BM_FONTS[fontSheet];
    if (!f || !str) return 0;
    var s = String(str);
    var scale = (size * 1.24) / f.capH;
    var totalW = 0;
    var prev = -1;
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      var g = f.chars[code];
      if (!g) continue;
      if (prev !== -1) {
        var k = f.kern[prev + ',' + code];
        if (k) totalW += k;
      }
      totalW += g[6];
      prev = code;
    }
    return totalW * scale;
  }

  var _fontTintCache = {};
  function _getTintedFontImg(fontSheet, img, color) {
    if (!color || color === '#ffffff' || color === '#fff' || color === 'white') return img;
    var key = fontSheet + '|' + color;
    if (_fontTintCache[key]) return _fontTintCache[key];
    try {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      if (!w || !h) return img;
      var oc = document.createElement('canvas');
      oc.width = w;
      oc.height = h;
      var octx = oc.getContext('2d');
      octx.drawImage(img, 0, 0);
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = color;
      octx.fillRect(0, 0, w, h);
      octx.globalCompositeOperation = 'source-over';
      _fontTintCache[key] = oc;
      return oc;
    } catch (e) {
      return img;
    }
  }

  function drawBMText(ctx, fontSheet, str, x, y, size, align, color) {
    if (!ctx || !str) return false;
    var f = BM_FONTS[fontSheet];
    if (!f) return false;
    var img = sheets[fontSheet];
    if (!img || img.complete === false || (img.naturalWidth !== undefined && img.naturalWidth === 0)) {
      return false;
    }
    var srcImg = color ? _getTintedFontImg(fontSheet, img, color) : img;

    var s = String(str);
    var scale = (size * 1.24) / f.capH;
    var totalW = 0;
    var prev = -1;
    var i, code, g, k;

    for (i = 0; i < s.length; i++) {
      code = s.charCodeAt(i);
      g = f.chars[code];
      if (!g) continue;
      if (prev !== -1) {
        k = f.kern[prev + ',' + code];
        if (k) totalW += k;
      }
      totalW += g[6];
      prev = code;
    }

    var curX = x;
    if (align === 'right') {
      curX = x - totalW * scale;
    } else if (!align || align === 'center') {
      curX = x - (totalW * scale) / 2;
    }
    var topY = y - f.centerY * scale;

    try {
      prev = -1;
      for (i = 0; i < s.length; i++) {
        code = s.charCodeAt(i);
        g = f.chars[code];
        if (!g) continue;
        if (prev !== -1) {
          k = f.kern[prev + ',' + code];
          if (k) curX += k * scale;
        }
        var gw = g[2], gh = g[3];
        if (gw > 0 && gh > 0) {
          ctx.drawImage(
            srcImg,
            g[0], g[1], gw, gh,
            curX + g[4] * scale,
            topY + g[5] * scale,
            gw * scale,
            gh * scale
          );
        }
        curX += g[6] * scale;
        prev = code;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  var _iconAtlasLoading = false;
  var _iconImgCache = {};
  var _iconImgOrder = [];

  function ensureIconAtlas() {
    if (window.GD_ICON_ATLAS || _iconAtlasLoading) return;
    if (typeof document === 'undefined' || !document.createElement) return;
    _iconAtlasLoading = true;
    try {
      var s = document.createElement('script');
      s.src = 'assets/icons/gd-icons-meta.js';
      s.async = true;
      s.onerror = function () { _iconAtlasLoading = false; };
      (document.head || document.body || document.documentElement).appendChild(s);
    } catch (e) {
      _iconAtlasLoading = false;
    }
  }

  function getIconMeta(key) {
    ensureIconAtlas();
    return (window.GD_ICON_ATLAS && window.GD_ICON_ATLAS[key]) || null;
  }

  function getIconSheet(key) {
    if (!key) return null;
    var img = _iconImgCache[key];
    if (img) return img;
    if (_iconImgOrder.length >= 48) {
      var oldKey = _iconImgOrder.shift();
      if (oldKey) delete _iconImgCache[oldKey];
    }
    img = new Image();
    img.src = 'assets/icons/' + key + '.png';
    _iconImgCache[key] = img;
    _iconImgOrder.push(key);
    return img;
  }

  return {
    load: load,
    ensureShopSheets: ensureShopSheets,
    ensureSecretSheets: ensureSecretSheets,
    ensureTowerSheets: ensureTowerSheets,
    ensureGarageSheets: ensureGarageSheets,
    ensureMenuBgSheets: ensureMenuBgSheets,
    ensureTutorialSheets: ensureTutorialSheets,
    ensureLevelSheets: ensureLevelSheets,
    ensureIconAtlas: ensureIconAtlas,
    getIconMeta: getIconMeta,
    getIconSheet: getIconSheet,
    loadImageLazy: loadImageLazy,
    isReady: function () { return ready; },
    getProgress: getProgress,
    drawSprite: drawSprite,
    draw9Slice: draw9Slice,
    drawBMText: drawBMText,
    measureBMText: measureBMText,
    draw: drawSpriteScaled,
    getSpriteRect: getSpriteRect,
    getAtlas: function () { return atlas; },
    getMenuAtlas: function () { return menuAtlas; },
    getSheet: function () { return mainSheet; },
    clearSpriteCache: function () { _spCvCache = {}; _spCvCount = 0; _spCvPixels = 0; },
    getSheetByName: function (n) {
      var img = sheets[n] || null;
      if (img && img._sheetScale === undefined && img.naturalWidth > 0) {
        _applySheetScale(n, img);
      }
      return img;
    }
  };
})();
