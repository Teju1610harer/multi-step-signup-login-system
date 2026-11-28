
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

    // These names must match backend controller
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
      setShowLogin(true);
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

      alert(`Login successful! Welcome ${result.user.fullName}`);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Something went wrong'
      );
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    setIsLoggedIn(false);
    setShowLogin(true);
    setProfile(null);
    setProfileError('');

    alert('You have been logged out successfully!');
  };

  // Profile screen
  if (isLoggedIn) {
    return (
      <div className="page-container">
        <div className="signup-card">
          <h1>My Profile</h1>

          {profileLoading && (
            <p>Loading your profile...</p>
          )}

          {profileError && (
            <p className="error">{profileError}</p>
          )}

          {profile && (
            <div className="profile-details">
              <p>
                <strong>Full Name:</strong> {profile.fullName}
              </p>

              <p>
                <strong>Email:</strong> {profile.email}
              </p>

              <p>
                <strong>Mobile:</strong> {profile.mobile}
              </p>

              <p>
                <strong>Gender:</strong> {profile.gender}
              </p>

              <p>
                <strong>Date of Birth:</strong>{' '}
                {new Date(profile.dob).toLocaleDateString()}
              </p>

              <p>
                <strong>Bio:</strong> {profile.bio || 'Not provided'}
              </p>

              <p>
                <strong>Email Verified:</strong>{' '}
                {profile.isVerified ? 'Yes' : 'No'}
              </p>
            </div>
          )}

          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    );
  }

  // Signup and Login screens
  return (
    <div className="page-container">
      <div className="signup-card">

        {showLogin ? (
          <>
            <h1>Welcome Back!</h1>

            <p className="subtitle">
              Login to your account.
            </p>

            <form onSubmit={handleLoginSubmit(onLoginSubmit)}>
              <label>Email Address</label>

              <input
                type="email"
                placeholder="Enter your email"
                {...registerLogin('email')}
              />

              {loginErrors.email && (
                <p className="error">{loginErrors.email.message}</p>
              )}

              <label>Password</label>

              <input
                type="password"
                placeholder="Enter your password"
                {...registerLogin('password')}
              />

              {loginErrors.password && (
                <p className="error">{loginErrors.password.message}</p>
              )}

              <button type="submit">
                Login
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
          </>
        ) : (
          <>
            <h1>Create Your Account</h1>

            <p className="backend-status">
              Backend: {backendStatus}
            </p>

            <div className="progress">
              <span className={currentStep >= 1 ? 'active' : ''}>1</span>
              <div className="progress-line"></div>
              <span className={currentStep >= 2 ? 'active' : ''}>2</span>
              <div className="progress-line"></div>
              <span className={currentStep >= 3 ? 'active' : ''}>3</span>
            </div>

            {currentStep === 1 ? (
              <>
                <p className="subtitle">
                  Enter your personal information to get started.
                </p>

                <h2>Personal Information</h2>

                <form onSubmit={handleSubmit(onSubmit)}>
                  <label>Full Name</label>

                  <input
                    type="text"
                    placeholder="Enter your full name"
                    {...register('fullName')}
                  />

                  {errors.fullName && (
                    <p className="error">{errors.fullName.message}</p>
                  )}

                  <label>Email Address</label>

                  <input
                    type="email"
                    placeholder="Enter your email"
                    {...register('email')}
                  />

                  {errors.email && (
                    <p className="error">{errors.email.message}</p>
                  )}

                  <label>Mobile Number</label>

                  <input
                    type="tel"
                    placeholder="Enter your mobile number"
                    {...register('mobile')}
                  />

                  {errors.mobile && (
                    <p className="error">{errors.mobile.message}</p>
                  )}

                  <label>Date of Birth</label>

                  <input
                    type="date"
                    {...register('dateOfBirth')}
                  />

                  {errors.dateOfBirth && (
                    <p className="error">{errors.dateOfBirth.message}</p>
                  )}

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

                  <label>Password</label>

                  <input
                    type="password"
                    placeholder="Create a password"
                    {...register('password')}
                  />

                  {errors.password && (
                    <p className="error">{errors.password.message}</p>
                  )}

                  <p className="password-strength">
                    Password strength:{' '}
                    <strong>{getPasswordStrength()}</strong>
                  </p>

                  <label>Confirm Password</label>

                  <input
                    type="password"
                    placeholder="Confirm your password"
                    {...register('confirmPassword')}
                  />

                  {errors.confirmPassword && (
                    <p className="error">{errors.confirmPassword.message}</p>
                  )}

                  <button type="submit">
                    Continue
                  </button>
                </form>

                <p className="login-text">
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
                </p>
              </>
            ) : currentStep === 2 ? (
              <>
                <p className="subtitle">
                  Upload your profile image and required documents.
                </p>

                <h2>Profile & Documents</h2>

                <label>Profile Image (JPG / PNG)</label>

                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;

                    if (file && validateFile(file, ['image/jpeg', 'image/png'])) {
                      setProfileImage(file);
                    } else {
                      setProfileImage(null);
                      event.target.value = '';
                    }
                  }}
                />

                {profileImage && (
                  <div>
                    <p>{profileImage.name}</p>

                    <img
                      src={URL.createObjectURL(profileImage)}
                      alt="Profile preview"
                      style={{
                        width: '120px',
                        height: '120px',
                        objectFit: 'cover',
                        borderRadius: '50%',
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => setProfileImage(null)}
                    >
                      Remove Image
                    </button>
                  </div>
                )}

                <label>Identity Proof (PDF / JPG / PNG)</label>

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
                  <p>
                    {identityProof.name}{' '}
                    <button
                      type="button"
                      onClick={() => setIdentityProof(null)}
                    >
                      Remove
                    </button>
                  </p>
                )}

                <label>Address Proof (PDF / JPG / PNG)</label>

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
                  <p>
                    {addressProof.name}{' '}
                    <button
                      type="button"
                      onClick={() => setAddressProof(null)}
                    >
                      Remove
                    </button>
                  </p>
                )}

                <label>Short Bio</label>

                <textarea
                  placeholder="Write a short description about yourself"
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  rows={4}
                />

                <button
                  type="button"
                  onClick={handleDocumentUpload}
                  disabled={uploadLoading}
                >
                  {uploadLoading ? 'Uploading...' : 'Upload Documents'}
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  disabled={uploadLoading}
                >
                  Back
                </button>
              </>
            ) : (
              <>
                <h2>Step 3 - OTP Verification</h2>

                <p className="subtitle">
                  Enter the 6-digit OTP sent to {signupEmail}.
                </p>

                {otpMessage && <p>{otpMessage}</p>}

                <label htmlFor="signup-otp">Enter OTP</label>
                <input
                  id="signup-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(event) =>
                    setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                />

                <button
                  type="button"
                  onClick={verifyOtp}
                  disabled={otpLoading || otp.length !== 6}
                >
                  {otpLoading ? 'Please wait...' : 'Verify OTP'}
                </button>

                <button type="button" onClick={sendOtp} disabled={otpLoading}>
                  Resend OTP
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  disabled={otpLoading}
                >
                  Back
                </button>
              </>
            )}
          </>
        )}

      </div>
    </div>
  );
}

export default App;
