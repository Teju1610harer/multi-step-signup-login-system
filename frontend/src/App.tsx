
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import './App.css';

// Signup validation
const signupSchema = z.object({
  fullName: z.string().min(3, 'Name must contain at least 3 characters'),
  email: z.email('Enter a valid email address'),
  mobile: z.string().regex(
    /^\+?[0-9]{10,15}$/,
    'Enter a valid mobile number (10-15 digits)'
  ),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other'], {
    error: 'Please select your gender',
  }),
  password: z.string().min(8, 'Password must contain at least 8 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine(
  (data) => data.password === data.confirmPassword,
  {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  }
);

type SignupFormData = z.infer<typeof signupSchema>;

// Login validation
const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password must contain at least 8 characters'),
});

type LoginFormData = z.infer<typeof loginSchema>;

// Profile data type
type UserProfile = {
  id: number;
  fullName: string;
  email: string;
  mobile: string;
  gender: string;
  dob: string;
  bio: string | null;
  isVerified: boolean;
  createdAt: string;
};

function App() {
  const [showLogin, setShowLogin] = useState(false);
  const [showHome, setShowHome] = useState(!Boolean(localStorage.getItem('accessToken')));
  const [showSuccess, setShowSuccess] = useState(false);
  const [signupEmail, setSignupEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');

  // Signup steps
  const [currentStep, setCurrentStep] = useState(1);
  const [userId, setUserId] = useState<number | null>(null);
  const [uploadToken, setUploadToken] = useState('');

  // Document states
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [identityProof, setIdentityProof] = useState<File | null>(null);
  const [addressProof, setAddressProof] = useState<File | null>(null);
  const [bio, setBio] = useState('');
  const [uploadLoading, setUploadLoading] = useState(false);

  // Login states
  const [isLoggedIn, setIsLoggedIn] = useState(
    Boolean(localStorage.getItem('accessToken'))
  );

  // Backend status
  const [backendStatus, setBackendStatus] = useState('Checking backend...');

  // Profile states
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Signup form
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: '',
      email: '',
      mobile: '',
      dateOfBirth: '',
      password: '',
      confirmPassword: '',
    },
  });

  // Login form
  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErrors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  // Password strength
  const password = watch('password');

  const getPasswordStrength = () => {
    if (!password) return 'Not entered';
    if (password.length < 6) return 'Weak';
    if (password.length < 10) return 'Medium';
    return 'Strong';
  };

  // Backend connection
  useEffect(() => {
    const controller = new AbortController();

    fetch('http://localhost:3000/health', {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Backend request failed');
        }
        return response.json();
      })
      .then((data) => {
        setBackendStatus(data.message);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setBackendStatus('Backend connection failed');
        }
      });

    return () => controller.abort();
  }, []);

  // Fetch logged-in user's profile
  useEffect(() => {
    if (!isLoggedIn) {
      setProfile(null);
      return;
    }

    const controller = new AbortController();

    const fetchProfile = async () => {
      setProfileLoading(true);
      setProfileError('');

      try {
        const token = localStorage.getItem('accessToken');

        if (!token) {
          throw new Error('Please login again.');
        }

        const response = await fetch(
          'http://localhost:3000/auth/profile',
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            typeof result.message === 'string'
              ? result.message
              : 'Could not fetch profile'
          );
        }

        setProfile(result.user);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          return;
        }

        setProfileError(
          error instanceof Error
            ? error.message
            : 'Something went wrong'
        );
      } finally {
        if (!controller.signal.aborted) {
          setProfileLoading(false);
        }
      }
    };

    fetchProfile();

    return () => controller.abort();
  }, [isLoggedIn]);

  // Step 1 - Signup submit
  const onSubmit = async (data: SignupFormData) => {
    try {
      const response = await fetch('http://localhost:3000/auth/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...data,
          gender:
            data.gender.charAt(0).toUpperCase() +
            data.gender.slice(1),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(', ')
            : result.message || 'Signup failed'
        );
      }

      if (!result.user?.id) {
        throw new Error('User ID was not received from backend');
      }

      if (!result.uploadToken) {
        throw new Error('Upload token was not received from backend');
      }

      setUserId(result.user.id);
      setSignupEmail(data.email);
      setUploadToken(result.uploadToken);
      setCurrentStep(2);
      setShowHome(false);
      setShowLogin(false);

      alert('Personal information saved! Upload your documents now.');

      console.log('Signup response:', result);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Something went wrong'
      );
    }
  };

  // Validate selected file
  const validateFile = (
    file: File,
    allowedTypes: string[]
  ) => {
    if (!allowedTypes.includes(file.type)) {
      alert('Invalid file type. Please select an allowed file.');
      return false;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5 MB.');
      return false;
    }

    return true;
  };

  // Step 2 - Upload documents
  const handleDocumentUpload = async () => {
    if (!userId) {
      alert('User ID is missing. Please complete Step 1 again.');
      return;
    }

    if (!profileImage || !identityProof || !addressProof) {
      alert('Please select all three documents.');
      return;
    }

    const formData = new FormData();

    formData.append('profilePhoto', profileImage);
    formData.append('identityDocument', identityProof);
    formData.append('addressProof', addressProof);
    formData.append('bio', bio);

    setUploadLoading(true);

    try {
      const token = uploadToken;

      if (!token) {
        throw new Error('Please login first to upload documents.');
      }

      const response = await fetch(
        `http://localhost:3000/auth/${userId}/documents`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === 'string'
            ? result.message
            : 'Document upload failed'
        );
      }

      alert('Documents uploaded successfully!');
      console.log('Upload response:', result);

      await sendOtp();
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Something went wrong'
      );
    } finally {
      setUploadLoading(false);
    }
  };

  // Step 3 - Send OTP to the signup email
  const sendOtp = async (): Promise<boolean> => {
    if (!signupEmail) {
      alert('Email address is missing. Please complete Step 1 again.');
      return false;
    }

    setOtpLoading(true);
    setOtpMessage('');

    try {
      const response = await fetch('http://localhost:3000/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signupEmail }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(', ')
            : result.message || 'Could not send OTP'
        );
      }

      setOtp('');
      setCurrentStep(3);
      setOtpMessage('OTP sent successfully. Please check your email.');
      return true;
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not send OTP');
      return false;
    } finally {
      setOtpLoading(false);
    }
  };

  // Verify the six-digit OTP
  const verifyOtp = async () => {
    if (!/^\d{6}$/.test(otp)) {
      alert('Please enter a valid 6-digit OTP.');
      return;
    }

    setOtpLoading(true);

    try {
      const response = await fetch('http://localhost:3000/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signupEmail, otp }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          Array.isArray(result.message)
            ? result.message.join(', ')
            : result.message || 'OTP verification failed'
        );
      }

      alert('Email verified successfully! Your account is activated.');
      setOtp('');
      setOtpMessage('');
      setCurrentStep(1);
      setShowSuccess(true);
      setShowLogin(false);
      setShowHome(false);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'OTP verification failed');
    } finally {
      setOtpLoading(false);
    }
  };

  // Login submit
  const onLoginSubmit = async (data: LoginFormData) => {
    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.message === 'string'
            ? result.message
            : 'Login failed'
        );
      }

      if (!result.accessToken) {
        throw new Error('Access token was not received');
      }

      localStorage.setItem('accessToken', result.accessToken);

      setIsLoggedIn(true);
      setShowLogin(false);
      setShowHome(false);
      setShowSuccess(false);

      alert(`Login successful! Welcome ${result.user.fullName}`);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Something went wrong'
      );
    }
  };

  // Secure Logout
  const handleLogout = async () => {
    const token = localStorage.getItem('accessToken');
    let serverLogoutSuccessful = false;

    try {
      if (token) {
        const response = await fetch('http://localhost:3000/auth/logout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error('Server logout failed');
        }

        serverLogoutSuccessful = true;
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('accessToken');
      setIsLoggedIn(false);
      setShowLogin(true);
      setShowHome(false);
      setShowSuccess(false);
      setProfile(null);
      setProfileError('');
    }

    if (serverLogoutSuccessful || !token) {
      alert('You have been logged out successfully!');
    } else {
      alert(
        'You are logged out on this device, but server-side logout could not be confirmed. Please try again when the backend is available.',
      );
    }
  };

  // Shared registration header
  const RegistrationHeader = () => (
    <header className="registration-header">
      <div className="header-top">
        <span className="brand">KINORA</span>
        <span className="header-contact">Secure identity onboarding</span>
      </div>
      <h1>Create Your KINORA Account</h1>
      <p>A secure and simple way to verify your identity, manage your documents, and access personalized services.</p>
      <ul className="hero-points">
        <li><span>✓</span> Multi-step registration</li>
        <li><span>✓</span> Secure document upload</li>
        <li><span>✓</span> Email verification with OTP</li>
        <li><span>✓</span> Protected account access</li>
      </ul>
      <div className="hero-note">SECURE IDENTITY ONBOARDING</div>
    </header>
  );

  // Signup step navigation
  const StepNavigation = () => (
    <nav className="step-navigation" aria-label="Signup progress">
      {[
        { number: 1, label: 'Your Profile' },
        { number: 2, label: 'Documents' },
        { number: 3, label: 'Email Verification' },
      ].map((step) => (
        <div
          className={`step-tab ${
            currentStep === step.number ? 'current' : ''
          } ${
            currentStep > step.number ? 'completed' : ''
          }`}
          key={step.number}
        >
          <span className="step-number">
            {currentStep > step.number ? '✓' : step.number}
          </span>
          <span>{step.label}</span>
        </div>
      ))}
    </nav>
  );

  // Profile screen
  if (isLoggedIn) {
    return (
      <div className="page-container">
        <main className="app-shell profile-shell">
          <RegistrationHeader />

          <section className="content-panel">
            <h2>My Profile</h2>

            {profileLoading && <p>Loading your profile...</p>}
            {profileError && <p className="error">{profileError}</p>}

            {profile && (
              <div className="profile-details">
                <p><strong>Full Name:</strong> {profile.fullName}</p>
                <p><strong>Email:</strong> {profile.email}</p>
                <p><strong>Mobile:</strong> {profile.mobile}</p>
                <p><strong>Gender:</strong> {profile.gender}</p>
                <p>
                  <strong>Date of Birth:</strong>{' '}
                  {new Date(profile.dob).toLocaleDateString()}
                </p>
                <p><strong>Bio:</strong> {profile.bio || 'Not provided'}</p>
                <p>
                  <strong>Email Verified:</strong>{' '}
                  {profile.isVerified ? 'Yes' : 'No'}
                </p>
              </div>
            )}

            <button type="button" onClick={handleLogout}>
              Logout
            </button>
          </section>
        </main>
      </div>
    );
  }

  // Signup and Login screens

  // New Kinora home page
  if (showHome && !showLogin && !showSuccess) {
    return (
      <div className="kinora-home">
        <header className="home-nav">
          <a className="kinora-wordmark" href="#home"><span>K</span> KINORA</a>
          <nav><a href="#how-it-works">How it works</a><a href="#our-promise">Our promise</a>
            <button type="button" onClick={() => { setShowHome(false); setShowLogin(true); }}>Log in ↗</button>
          </nav>
        </header>
        <section className="home-hero">
          <div className="home-copy">
            <span className="eyebrow">A DIGITAL IDENTITY EXPERIENCE</span>
            <h1>Make your identity feel <em>at home.</em></h1>
            <p>A considered, secure way to bring your personal details and essential documents together. Start once, verify simply, and move forward confidently.</p>
            <div className="home-actions">
              <button className="primary-button" type="button" onClick={() => { setShowHome(false); setShowLogin(false); setCurrentStep(1); }}>Create your account <span>→</span></button>
              <button className="home-login-link" type="button" onClick={() => { setShowHome(false); setShowLogin(true); }}>I already have an account</button>
            </div>
            <div className="home-caption"><span>01 / PRIVATE BY DESIGN</span><span>02 / SIMPLE BY NATURE</span></div>
          </div>
          <div className="home-art" aria-label="Kinora identity card illustration">
            <div className="art-ring ring-a"></div><div className="art-ring ring-b"></div>
            <div className="identity-card"><small>IDENTITY / NO. 001</small><strong>K</strong><i></i><footer><span>YOUR DETAILS</span><span>YOUR CONTROL</span></footer></div>
            <div className="art-label">A LITTLE MORE<br/><em>YOU.</em></div>
          </div>
        </section>
        <section className="home-steps" id="how-it-works">
          <article><b>01</b><strong>Tell us about you</strong><small>A few essential details to begin.</small></article>
          <article><b>02</b><strong>Add your documents</strong><small>Upload clear, supported files.</small></article>
          <article><b>03</b><strong>Verify and continue</strong><small>Confirm your email with a one-time code.</small></article>
        </section>
        <section className="home-promise" id="our-promise"><span className="eyebrow">THE KINORA PROMISE</span><h2>Clarity at every step.<br/><em>Confidence at the end.</em></h2><p>A focused process, a calm experience and secure authentication at every stage.</p></section>
        <footer className="home-footer"><span>KINORA © 2026</span><span>YOUR IDENTITY, IN GOOD HANDS</span></footer>
      </div>
    );
  }

  // New account-created confirmation view
  if (showSuccess) {
    return (
      <div className="page-container">
        <main className="app-shell success-shell">
          <RegistrationHeader />
          <section className="content-panel success-panel">
            <div className="success-symbol">✓</div>
            <span className="eyebrow">ALL SET · EMAIL VERIFIED</span>
            <h2>Your account is ready.</h2>
            <p>Your email has been verified and your Kinora account is now active. Sign in to continue to your private space.</p>
            <button className="primary-button" type="button" onClick={() => { setShowSuccess(false); setShowLogin(true); }}>Go to login <span>→</span></button>
            <button className="home-login-link" type="button" onClick={() => { setShowSuccess(false); setShowHome(true); }}>Back to home</button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="page-container">
      <main className="app-shell">
        <RegistrationHeader />

        {showLogin ? (
          <section className="content-panel login-panel">
            <div className="section-heading">
              <span className="eyebrow">WELCOME BACK</span>
              <h2>Login to your account</h2>
              <p>Enter your registered email and password.</p>
            </div>

            <form
              className="form-grid single-column"
              onSubmit={handleLoginSubmit(onLoginSubmit)}
            >
              <div className="field-group">
                <label>Email Address</label>
                <input
                  type="email"
                  placeholder="Enter your email"
                  {...registerLogin('email')}
                />
                {loginErrors.email && (
                  <p className="error">{loginErrors.email.message}</p>
                )}
              </div>

              <div className="field-group">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  {...registerLogin('password')}
                />
                {loginErrors.password && (
                  <p className="error">{loginErrors.password.message}</p>
                )}
              </div>

              <button className="primary-button full-width" type="submit">
                Login to Account <span>→</span>
              </button>
            </form>

            <p className="login-text">
              New user?{' '}
              <a
                href="#"
                onClick={(event) => {
                  event.preventDefault();
                  setShowLogin(false);
                }}
              >
                Create Account
              </a>
            </p>
          </section>
        ) : (
          <section className="content-panel">
            <div className="status-row">
              <span className="eyebrow">ACCOUNT REGISTRATION</span>
              <span
                className={`connection-status ${
                  backendStatus.includes('failed') ? 'offline' : 'online'
                }`}
              >
                <i />
                {backendStatus.includes('failed')
                  ? 'Backend offline'
                  : backendStatus.includes('Checking')
                    ? 'Checking connection'
                    : 'Backend connected'}
              </span>
            </div>

            <StepNavigation />

            {currentStep === 1 && (
              <>
                <div className="section-heading">
                  <span className="eyebrow">STEP 01</span>
                  <h2>Your Profile</h2>
                  <p>
                    Enter your personal information to create your account.
                  </p>
                </div>

                <form
                  className="form-grid"
                  onSubmit={handleSubmit(onSubmit)}
                >
                  <div className="field-group">
                    <label>Full Name</label>
                    <input
                      type="text"
                      placeholder="Enter your full name"
                      {...register('fullName')}
                    />
                    {errors.fullName && (
                      <p className="error">{errors.fullName.message}</p>
                    )}
                  </div>

                  <div className="field-group">
                    <label>Email Address</label>
                    <input
                      type="email"
                      placeholder="Enter your email"
                      {...register('email')}
                    />
                    {errors.email && (
                      <p className="error">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="field-group">
                    <label>Mobile Number</label>
                    <input
                      type="tel"
                      placeholder="Enter your mobile number"
                      {...register('mobile')}
                    />
                    {errors.mobile && (
                      <p className="error">{errors.mobile.message}</p>
                    )}
                  </div>

                  <div className="field-group">
                    <label>Date of Birth</label>
                    <input type="date" {...register('dateOfBirth')} />
                    {errors.dateOfBirth && (
                      <p className="error">{errors.dateOfBirth.message}</p>
                    )}
                  </div>

                  <div className="field-group">
                    <label>Gender</label>
                    <select {...register('gender')} defaultValue="">
                      <option value="" disabled>Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {errors.gender && (
                      <p className="error">{errors.gender.message}</p>
                    )}
                  </div>

                  <div className="field-group">
                    <label>Password</label>
                    <input
                      type="password"
                      placeholder="Create a password"
                      {...register('password')}
                    />
                    <div className="strength-row">
                      <span>Password strength</span>
                      <strong
                        className={`strength-${getPasswordStrength()
                          .toLowerCase()
                          .replace(' ', '-')}`}
                      >
                        {getPasswordStrength()}
                      </strong>
                    </div>
                    {errors.password && (
                      <p className="error">{errors.password.message}</p>
                    )}
                  </div>

                  <div className="field-group">
                    <label>Confirm Password</label>
                    <input
                      type="password"
                      placeholder="Confirm your password"
                      {...register('confirmPassword')}
                    />
                    {errors.confirmPassword && (
                      <p className="error">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>

                  <div className="form-actions full-width">
                    <span className="action-note">
                      Already have an account?{' '}
                      <a
                        href="#"
                        onClick={(event) => {
                          event.preventDefault();
                          setShowLogin(true);
                        }}
                      >
                        Login
                      </a>
                    </span>

                    <button className="primary-button" type="submit">
                      Next Step <span>→</span>
                    </button>
                  </div>
                </form>
              </>
            )}

            {currentStep === 2 && (
              <>
                <div className="section-heading">
                  <span className="eyebrow">STEP 02</span>
                  <h2>Upload Your Documents</h2>
                  <p>
                    Add a profile photo and the documents required to verify
                    your identity.
                  </p>
                </div>

                <div className="upload-grid">
                  <div className="field-group upload-field">
                    <label>
                      Profile Photo <small>JPG or PNG · Max 5 MB</small>
                    </label>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;

                        if (
                          file &&
                          validateFile(file, ['image/jpeg', 'image/png'])
                        ) {
                          setProfileImage(file);
                        } else {
                          setProfileImage(null);
                          event.target.value = '';
                        }
                      }}
                    />

                    {profileImage && (
                      <div className="file-preview">
                        <img
                          src={URL.createObjectURL(profileImage)}
                          alt="Profile preview"
                        />
                        <span>{profileImage.name}</span>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setProfileImage(null)}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="field-group upload-field">
                    <label>
                      Identity Proof <small>PDF, JPG or PNG · Max 5 MB</small>
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;

                        if (
                          file &&
                          validateFile(file, [
                            'application/pdf',
                            'image/jpeg',
                            'image/png',
                          ])
                        ) {
                          setIdentityProof(file);
                        } else {
                          setIdentityProof(null);
                          event.target.value = '';
                        }
                      }}
                    />

                    {identityProof && (
                      <div className="file-preview">
                        <span className="file-icon">PDF</span>
                        <span>{identityProof.name}</span>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setIdentityProof(null)}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="field-group upload-field">
                    <label>
                      Address Proof <small>PDF, JPG or PNG · Max 5 MB</small>
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null;

                        if (
                          file &&
                          validateFile(file, [
                            'application/pdf',
                            'image/jpeg',
                            'image/png',
                          ])
                        ) {
                          setAddressProof(file);
                        } else {
                          setAddressProof(null);
                          event.target.value = '';
                        }
                      }}
                    />

                    {addressProof && (
                      <div className="file-preview">
                        <span className="file-icon">FILE</span>
                        <span>{addressProof.name}</span>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setAddressProof(null)}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="field-group">
                    <label>
                      Short Bio <small>Optional</small>
                    </label>
                    <textarea
                      placeholder="Tell us a little about yourself"
                      value={bio}
                      onChange={(event) => setBio(event.target.value)}
                      rows={4}
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    disabled={uploadLoading}
                  >
                    ← Back
                  </button>

                  <button
                    className="primary-button"
                    type="button"
                    onClick={handleDocumentUpload}
                    disabled={uploadLoading}
                  >
                    {uploadLoading ? 'Uploading...' : 'Upload & Continue →'}
                  </button>
                </div>
              </>
            )}

            {currentStep === 3 && (
              <>
                <div className="section-heading">
                  <span className="eyebrow">STEP 03</span>
                  <h2>Verify Your Email</h2>
                  <p>
                    Enter the six-digit verification code sent to{' '}
                    <strong>{signupEmail}</strong>.
                  </p>
                </div>

                {otpMessage && (
                  <p className="success-message">{otpMessage}</p>
                )}

                <div className="otp-area">
                  <div
                    className="otp-boxes"
                    aria-label="Six digit verification code"
                  >
                    {Array.from({ length: 6 }, (_, index) => (
                      <input
                        key={index}
                        aria-label={`OTP digit ${index + 1}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={otp[index] || ''}
                        onChange={(event) => {
                          const digit = event.target.value
                            .replace(/\D/g, '')
                            .slice(-1);

                          const next = otp.split('');
                          next[index] = digit;
                          setOtp(next.join('').slice(0, 6));

                          if (digit) {
                            (
                              event.currentTarget
                                .nextElementSibling as HTMLInputElement | null
                            )?.focus();
                          }
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Backspace' && !otp[index]) {
                            (
                              event.currentTarget
                                .previousElementSibling as HTMLInputElement | null
                            )?.focus();
                          }
                        }}
                      />
                    ))}
                  </div>

                  <p className="otp-hint">
                    The code expires after 5 minutes. Check your inbox and
                    spam folder.
                  </p>
                </div>

                <div className="form-actions otp-actions">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    disabled={otpLoading}
                  >
                    ← Back
                  </button>

                  <button
                    className="primary-button"
                    type="button"
                    onClick={verifyOtp}
                    disabled={otpLoading || otp.length !== 6}
                  >
                    {otpLoading ? 'Verifying...' : 'Verify & Activate →'}
                  </button>
                </div>

                <p className="resend-row">
                  Didn't receive the code?{' '}
                  <button
                    type="button"
                    className="text-button"
                    onClick={sendOtp}
                    disabled={otpLoading}
                  >
                    Resend OTP
                  </button>
                </p>
              </>
            )}
          </section>
        )}

        <footer className="app-footer">
          KINORA · Private by design · Simple by nature
        </footer>
      </main>
    </div>
  );
}

export default App;
