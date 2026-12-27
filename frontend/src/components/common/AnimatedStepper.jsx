import React, { Children, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import H3 from './H3';

const stepVariants = {
  enter: (dir) => ({
    x: dir >= 0 ? 20 : -20,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir) => ({
    x: dir >= 0 ? -20 : 20,
    opacity: 0,
  }),
};

export function AnimatedStepper({
  children,
  initialStep = 1,
  onStepChange = () => {},
  onFinalStepCompleted = () => {},
  stepCircleContainerClassName = '',
  stepContainerClassName = '',
  contentClassName = '',
  footerClassName = '',
  backButtonProps = {},
  nextButtonProps = {},
  backButtonText = 'Back',
  nextButtonText = 'Continue',
  completeButtonText = 'Complete',
  disableStepIndicators = false,
  renderStepIndicator,
  className = '',
  completedContent = null,
  ...rest
}) {
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [direction, setDirection] = useState(0);
  const stepsArray = Children.toArray(children);
  const totalSteps = stepsArray.length;
  const isCompleted = currentStep > totalSteps;
  const isLastStep = currentStep === totalSteps;

  const updateStep = (newStep) => {
    setCurrentStep(newStep);
    if (newStep > totalSteps) {
      onFinalStepCompleted();
    } else {
      onStepChange(newStep);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setDirection(-1);
      updateStep(currentStep - 1);
    }
  };

  const handleNext = () => {
    if (!isLastStep) {
      setDirection(1);
      updateStep(currentStep + 1);
    }
  };

  const handleComplete = () => {
    setDirection(1);
    updateStep(totalSteps + 1);
  };

  const handleJump = (clicked) => {
    setDirection(clicked > currentStep ? 1 : -1);
    updateStep(clicked);
  };

  return (
    <div className={`flex w-full flex-col items-center justify-center ${className}`} {...rest}>
      <div
        className={`w-full overflow-hidden rounded-[2rem] bg-white border border-[#E2E8F0] shadow-[0_24px_60px_-20px_rgba(26,26,26,0.08)] ${stepCircleContainerClassName}`}
      >
        {/* Step Indicators */}
        <div className={`flex w-full items-start px-5 sm:px-8 pt-7 pb-4 ${stepContainerClassName}`}>
          {stepsArray.map((child, index) => {
            const stepNumber = index + 1;
            const isNotLastStep = index < totalSteps - 1;
            const stepLabel = child?.props?.label;

            return (
              <React.Fragment key={stepNumber}>
                {renderStepIndicator ? (
                  renderStepIndicator({
                    step: stepNumber,
                    label: stepLabel,
                    currentStep,
                    onStepClick: handleJump,
                  })
                ) : (
                  <StepIndicator
                    step={stepNumber}
                    label={stepLabel}
                    disableStepIndicators={disableStepIndicators}
                    currentStep={currentStep}
                    onClickStep={handleJump}
                  />
                )}
                {isNotLastStep && <StepConnector isComplete={currentStep > stepNumber} />}
              </React.Fragment>
            );
          })}
        </div>

        {/* Dynamic Height Content Area */}
        <StepContentWrapper
          isCompleted={isCompleted}
          currentStep={currentStep}
          direction={direction}
          className={`space-y-4 px-5 sm:px-8 ${contentClassName}`}
        >
          {stepsArray[currentStep - 1]}
        </StepContentWrapper>

        {/* Completed State (optional) */}
        {isCompleted && completedContent && (
          <div className="px-5 sm:px-8 pb-7 pt-2">
            {completedContent({ reset: () => handleJump(1) })}
          </div>
        )}

        {/* Footer Actions */}
        {!isCompleted && (
          <div className={`px-5 sm:px-8 pb-7 pt-4 border-t border-[#F1F5F9] ${footerClassName}`}>
            <div className={`flex items-center ${currentStep !== 1 ? 'justify-between' : 'justify-end'}`}>
              {currentStep !== 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="text-sm font-medium text-[#64748B] hover:text-[#1A1A1A] transition-colors duration-300"
                  {...backButtonProps}
                >
                  {backButtonText}
                </button>
              )}
              <button
                type="button"
                onClick={isLastStep ? handleComplete : handleNext}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#F5A623] hover:bg-[#E09612] px-7 text-sm font-semibold tracking-tight text-white transition-all duration-300 active:scale-95 shadow-xs"
                {...nextButtonProps}
              >
                {isLastStep ? completeButtonText : nextButtonText}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StepContentWrapper({
  isCompleted,
  currentStep,
  direction,
  children,
  className = '',
}) {
  const [parentHeight, setParentHeight] = useState(0);

  return (
    <motion.div
      style={{ position: 'relative', overflow: 'hidden' }}
      animate={{ height: isCompleted ? 0 : parentHeight || 'auto' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className={className}
    >
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        {!isCompleted && (
          <SlideTransition
            key={currentStep}
            direction={direction}
            onHeightReady={(h) => setParentHeight(h)}
          >
            {children}
          </SlideTransition>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SlideTransition({ children, direction, onHeightReady }) {
  const containerRef = useRef(null);

  useLayoutEffect(() => {
    if (containerRef.current) {
      onHeightReady(containerRef.current.offsetHeight);
    }
  }, [children, onHeightReady]);

  return (
    <motion.div
      ref={containerRef}
      custom={direction}
      variants={stepVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{
        x: { type: 'spring', stiffness: 300, damping: 30 },
        opacity: { duration: 0.2 },
      }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}

export function Step({ children, title }) {
  return (
    <div className="py-4">
      {title && (
        <H3 className="mb-3 hover:text-[#F5A623]" staggerMs={20}>
          {title}
        </H3>
      )}
      <div className="text-sm text-[#64748B] leading-relaxed">{children}</div>
    </div>
  );
}

function StepIndicator({
  step,
  label,
  currentStep,
  onClickStep,
  disableStepIndicators = false,
}) {
  const status = currentStep === step ? 'active' : currentStep < step ? 'inactive' : 'complete';

  return (
    <button
      type="button"
      disabled={disableStepIndicators}
      onClick={() => !disableStepIndicators && onClickStep(step)}
      aria-label={label || `Step ${step}`}
      className={`group flex flex-col items-center text-center focus:outline-none ${
        !disableStepIndicators ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <motion.div
          animate={status}
          variants={{
            inactive: {
              scale: 1,
              backgroundColor: '#FFFFFF',
              color: '#64748B',
              borderColor: '#CBD5E1',
            },
            active: {
              scale: 1.05,
              backgroundColor: '#FFF5E0',
              color: '#E09612',
              borderColor: '#F5A623',
            },
            complete: {
              scale: 1,
              backgroundColor: '#F5A623',
              color: '#FFFFFF',
              borderColor: '#F5A623',
            },
          }}
          className="flex h-10 w-10 items-center justify-center rounded-full border-2 font-bold transition-colors duration-300"
        >
          {status === 'complete' ? (
            <Check className="h-5 w-5" />
          ) : (
            <span className="text-sm">{step}</span>
          )}
        </motion.div>

        {status === 'active' && (
          <motion.div
            layoutId="active-glow"
            className="absolute -inset-1 rounded-full bg-[#F5A623]/25 blur-sm pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </div>

      {label && (
        <span
          className={`mt-2 text-[11px] sm:text-xs font-semibold transition-colors max-w-[84px] leading-tight ${
            status === 'active'
              ? 'text-[#1A1A1A]'
              : 'text-[#64748B] group-hover:text-[#1A1A1A]'
          }`}
        >
          {label}
        </span>
      )}
    </button>
  );
}

function StepConnector({ isComplete }) {
  return (
    <div className="relative mx-2 sm:mx-3 mt-5 h-[2px] flex-1 overflow-hidden rounded-full bg-[#E2E8F0]">
      <motion.div
        className="absolute inset-0 bg-[#F5A623] origin-left"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: isComplete ? 1 : 0 }}
        transition={{ duration: 0.5, ease: [0.33, 1, 0.68, 1] }}
      />
    </div>
  );
}

export default AnimatedStepper;
