'use client';

import { useRef, useState } from 'react';

import { useSessionStore } from '@/app/_model/session-store';
import {
  login,
  LoginStep,
  type LoginStepProps,
  type LoginSubmitResult,
  type LoginValues,
} from '@/features/login';
import { parseAgreedIds, SignupModal, type SignupSocialSession } from '@/features/signup';
import { type SocialSignupRequest, startSocialLogin } from '@/features/social-login';
import { Logo, Modal } from '@/shared/ui';

interface LoginModalsProps {
  onCloseComplete: () => void;
  onComplete?: () => void;
  onPasswordReset?: LoginStepProps['onPasswordReset'];
  /** 소셜 인증을 마치고 가입만 남은 사용자의 정보. 주면 회원가입 모달부터 엽니다. */
  socialSignup?: SocialSignupRequest;
}

export function LoginModals({
  onCloseComplete,
  onComplete,
  onPasswordReset,
  socialSignup,
}: LoginModalsProps) {
  const saveSession = useSessionStore((state) => state.saveSession);
  const [social] = useState<SignupSocialSession | undefined>(() =>
    socialSignup
      ? {
          provider: socialSignup.provider === 'google' ? 'GOOGLE' : 'KAKAO',
          signupToken: socialSignup.signupToken,
          agreedIds: parseAgreedIds(socialSignup.agreedIds),
        }
      : undefined,
  );
  const [activeModal, setActiveModal] = useState<'login' | 'signup' | null>(
    socialSignup ? 'signup' : 'login',
  );
  const nextModalRef = useRef<'login' | 'signup' | null>(null);
  const [result, setResult] = useState<LoginSubmitResult>();
  const openCycleRef = useRef(0);

  /** 가입 응답에 토큰이 없어 입력한 정보로 로그인을 한 번 더 요청합니다. */
  async function handleSignedUp(values: LoginValues) {
    try {
      const result = await login(values);

      if (result.status === 'success') {
        saveSession(result);
      }
    } catch {
      // 가입은 끝났으므로 로그인 실패는 화면에 알리지 않습니다.
      console.error('가입 후 로그인을 처리하지 못했습니다.');
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    openCycleRef.current += 1;
    setResult(undefined);
    setActiveModal(nextOpen ? 'login' : null);
  }

  function switchModal(nextModal: 'login' | 'signup') {
    nextModalRef.current = nextModal;

    if (activeModal === 'login') {
      handleOpenChange(false);
    } else {
      setActiveModal(null);
    }
  }

  function handleCloseComplete() {
    if (nextModalRef.current) {
      setActiveModal(nextModalRef.current);
      nextModalRef.current = null;
    } else {
      onCloseComplete();
    }
  }

  async function handleSubmit(values: LoginValues) {
    const openCycle = openCycleRef.current;
    setResult(undefined);

    try {
      const nextResult = await login(values);

      if (openCycle !== openCycleRef.current) {
        return;
      }

      if (nextResult.status === 'success') {
        saveSession(nextResult);
        handleOpenChange(false);
        onComplete?.();
      } else if (nextResult.status === 'locked') {
        if (onPasswordReset) {
          onPasswordReset();
        } else {
          setResult(nextResult);
        }
      } else {
        setResult(nextResult);
      }
    } catch {
      // 요청·저장 오류를 이메일·비밀번호 불일치로 표시하지 않습니다.
      console.error('로그인을 처리하지 못했습니다.');
      return;
    }
  }

  return (
    <>
      <SignupModal
        loginHref="/login"
        onCloseComplete={handleCloseComplete}
        onComplete={
          // 가입 응답에 토큰이 없어 로그인을 한 번 더 요청합니다.
          socialSignup ? () => startSocialLogin(socialSignup.provider) : onComplete
        }
        onLogin={() => switchModal('login')}
        onSignedUp={handleSignedUp}
        onOpenChange={(open) => setActiveModal(open ? 'signup' : null)}
        onSocialLogin={(provider, agreedIds) => startSocialLogin(provider, agreedIds)}
        open={activeModal === 'signup'}
        social={social}
      />
      <Modal
        logo={<Logo />}
        onOpenChange={handleOpenChange}
        onOpenChangeComplete={(nextOpen) => {
          if (!nextOpen) {
            handleCloseComplete();
          }
        }}
        open={activeModal === 'login'}
      >
        <LoginStep
          failureCount={result?.status === 'invalid' ? result.failureCount : undefined}
          failureCountTotal={result?.status === 'invalid' ? result.failureCountTotal : undefined}
          loginError={
            result?.status === 'invalid' || result?.status === 'locked' ? result.status : undefined
          }
          onPasswordReset={() => onPasswordReset?.()}
          onSignup={() => switchModal('signup')}
          onSocialLogin={(provider) => startSocialLogin(provider)}
          onSubmit={handleSubmit}
        />
      </Modal>
    </>
  );
}
