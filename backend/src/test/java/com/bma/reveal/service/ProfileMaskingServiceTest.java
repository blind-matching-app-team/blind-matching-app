package com.bma.reveal.service;

import com.bma.reveal.dto.RevealDtos.MaskedProfileResponse;
import com.bma.common.entity.YesNo;
import com.bma.common.service.RegionService;
import com.bma.reveal.entity.RevealPolicy;
import com.bma.user.entity.ProfileImage;
import com.bma.user.entity.UserProfile;
import com.bma.user.repository.ProfileImageRepository;
import com.bma.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link ProfileMaskingService} 단위 테스트.
 *
 * <p>블라인드 서비스의 핵심 규칙을 회귀 테스트로 고정한다.
 * 기존 추천 API는 프로필 엔티티를 그대로 반환해 매칭 전부터 닉네임·직업·정확한 나이가
 * 모두 노출되고 있었다.</p>
 */
class ProfileMaskingServiceTest {

    private ProfileMaskingService maskingService;
    private ProfileImageRepository imageRepository;

    @BeforeEach
    void setUp() {
        // 이미지 조회는 mask 테스트의 관심사가 아니므로 목으로 대체한다(imageFor 테스트에서만 결과를 정한다).
        // RegionService 목은 Optional.empty() 를 돌려주므로 지역은 코드 접두 규칙으로 축약된다.
        // UserRepository 목은 Optional.empty() 를 돌려주므로 사진인증 배지는 false 다.
        imageRepository = Mockito.mock(ProfileImageRepository.class);
        maskingService = new ProfileMaskingService(
                imageRepository, Mockito.mock(RegionService.class), Mockito.mock(UserRepository.class));
    }

    @Test
    @DisplayName("레벨 0에서는 닉네임·직업·정확한 나이·키가 노출되지 않는다")
    void mask_level0_hidesIdentifyingFields() {
        MaskedProfileResponse masked =
                maskingService.mask(sampleProfile(), sampleImages(), RevealPolicy.LEVEL_HIDDEN);

        assertThat(masked.nickname()).isNull();
        assertThat(masked.age()).isNull();
        assertThat(masked.occupation()).isNull();
        assertThat(masked.heightCm()).isNull();

        // 나이대와 자기소개는 상대를 특정하지 않으므로 노출한다.
        assertThat(masked.ageGroup()).isNotNull();
        assertThat(masked.introduction()).isEqualTo("안녕하세요");
        // 지역은 시/도 수준까지만.
        assertThat(masked.regionCode()).isEqualTo("SEOUL");
        // 이미지는 실루엣만.
        assertThat(masked.imageKeys()).containsExactly("silhouette/1.png");
    }

    @Test
    @DisplayName("레벨 1에서는 나이·키·직업이 공개되지만 닉네임은 여전히 감춘다")
    void mask_level1_revealsPartialFields() {
        MaskedProfileResponse masked =
                maskingService.mask(sampleProfile(), sampleImages(), RevealPolicy.LEVEL_PARTIAL);

        assertThat(masked.nickname()).isNull();
        assertThat(masked.age()).isNotNull();
        assertThat(masked.occupation()).isEqualTo("디자이너");
        assertThat(masked.heightCm()).isEqualTo(172);
        assertThat(masked.imageKeys()).containsExactly("blurred/1.png");
    }

    @Test
    @DisplayName("레벨 2에서는 닉네임과 원본 이미지까지 모두 공개된다")
    void mask_level2_revealsEverything() {
        MaskedProfileResponse masked =
                maskingService.mask(sampleProfile(), sampleImages(), RevealPolicy.LEVEL_FULL);

        assertThat(masked.nickname()).isEqualTo("바다");
        assertThat(masked.age()).isNotNull();
        assertThat(masked.regionCode()).isEqualTo("SEOUL_GANGNAM");
        assertThat(masked.imageKeys()).containsExactly("original/1.png");
    }

    @Test
    @DisplayName("해당 단계용 이미지가 없으면 그 이미지는 목록에서 제외된다")
    void mask_skipsMissingImageVariant() {
        ProfileImage onlyOriginal = new ProfileImage();
        onlyOriginal.setUserId(1L);
        onlyOriginal.setOriginalObjectKey("original/2.png");
        // 블러/실루엣이 아직 생성되지 않은 상태

        MaskedProfileResponse masked = maskingService.mask(
                sampleProfile(), List.of(onlyOriginal), RevealPolicy.LEVEL_HIDDEN);

        // 원본 키가 낮은 단계에 새어 나가면 안 된다.
        assertThat(masked.imageKeys()).isEmpty();
    }

    @Test
    @DisplayName("상대 사진 파일(BMA-124): 전체 공개는 원본 키와 업로드 때 MIME, 부분 공개는 블러 키와 확장자 MIME")
    void imageFor_picksKeyByLevel() {
        Mockito.when(imageRepository.findByUserIdAndDeletedOrderByDisplayOrderAsc(1L, YesNo.N))
                .thenReturn(sampleImages());

        assertThat(maskingService.imageFor(1L, RevealPolicy.LEVEL_FULL))
                .contains(new ProfileMaskingService.RevealImage("original/1.png", "image/jpeg"));
        assertThat(maskingService.imageFor(1L, RevealPolicy.LEVEL_PARTIAL))
                .contains(new ProfileMaskingService.RevealImage("blurred/1.png", "image/png"));
        assertThat(maskingService.imageFor(1L, RevealPolicy.LEVEL_HIDDEN))
                .contains(new ProfileMaskingService.RevealImage("silhouette/1.png", "image/png"));
    }

    @Test
    @DisplayName("상대 사진 파일(BMA-124): 가공 이미지가 없으면 낮은 단계는 비어 있고 원본이 나가지 않는다 / 사진이 없으면 비어 있다")
    void imageFor_neverLeaksOriginalBelowFull() {
        ProfileImage onlyOriginal = new ProfileImage();
        onlyOriginal.setUserId(1L);
        onlyOriginal.setOriginalObjectKey("original/2.jpg");
        onlyOriginal.setContentType("image/jpeg");
        Mockito.when(imageRepository.findByUserIdAndDeletedOrderByDisplayOrderAsc(1L, YesNo.N))
                .thenReturn(List.of(onlyOriginal));

        assertThat(maskingService.imageFor(1L, RevealPolicy.LEVEL_HIDDEN)).isEmpty();
        assertThat(maskingService.imageFor(1L, RevealPolicy.LEVEL_PARTIAL)).isEmpty();
        assertThat(maskingService.imageFor(1L, RevealPolicy.LEVEL_FULL))
                .contains(new ProfileMaskingService.RevealImage("original/2.jpg", "image/jpeg"));
        assertThat(maskingService.imageFor(2L, RevealPolicy.LEVEL_FULL)).isEmpty();
    }

    /**
     * 테스트용 프로필을 만든다.
     *
     * @return 프로필 엔티티
     */
    private UserProfile sampleProfile() {
        UserProfile profile = UserProfile.emptyFor(1L);
        profile.setNickname("바다");
        profile.setBirthDate(LocalDate.now().minusYears(28));
        profile.setGenderCode("FEMALE");
        profile.setRegionCode("SEOUL_GANGNAM");
        profile.setMbtiCode("INFJ");
        profile.setOccupation("디자이너");
        profile.setHeightCm(172);
        profile.setIntroduction("안녕하세요");
        return profile;
    }

    /**
     * 세 단계 이미지가 모두 준비된 테스트용 이미지를 만든다.
     *
     * @return 이미지 목록
     */
    private List<ProfileImage> sampleImages() {
        ProfileImage image = new ProfileImage();
        image.setUserId(1L);
        image.setOriginalObjectKey("original/1.png");
        // 원본은 확장자와 다르게 둬서, 원본 MIME 은 확장자가 아니라 업로드 때 값을 쓴다는 걸 확인한다.
        image.setContentType("image/jpeg");
        image.setBlurredObjectKey("blurred/1.png");
        image.setSilhouetteObjectKey("silhouette/1.png");
        return List.of(image);
    }
}
