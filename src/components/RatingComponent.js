import React, { useState } from 'react';
import { StarIcon } from '@heroicons/react/24/solid';
import { useAuth } from '../contexts/AuthContext';

const RatingComponent = ({ projectId, ratings = [], userRating, averageRating, totalRatings, onRatingUpdate }) => {
  const { user, api } = useAuth();
  const [rating, setRating] = useState(userRating || 0);
  const [review, setReview] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (rating === 0) {
      alert('Please select a rating');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.post(`/api/projects/${projectId}/rate`, {
        rating,
        review: review.trim()
      });

      onRatingUpdate(response.data);
      setShowReviewForm(false);
    } catch (error) {
      console.error('Failed to submit rating:', error);
      alert('Failed to submit rating. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStars = (interactive = false) => {
    return (
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && setRating(star)}
            className={`${
              interactive
                ? 'hover:scale-110 transition-transform duration-200'
                : 'cursor-default'
            }`}
          >
            <StarIcon
              className={`h-5 w-5 ${
                star <= (interactive ? rating : averageRating)
                  ? 'text-yellow-400'
                  : 'text-gray-300'
              }`}
            />
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Project Rating</h3>
        <div className="flex items-center space-x-2">
          <span className="text-2xl font-bold text-gray-900">
            {averageRating.toFixed(1)}
          </span>
          <span className="text-sm text-gray-500">
            ({totalRatings} {totalRatings === 1 ? 'rating' : 'ratings'})
          </span>
        </div>
      </div>

      {/* Average Rating Display */}
      <div className="mb-4">
        <p className="text-sm text-gray-600 mb-2">Average Rating:</p>
        {renderStars(false)}
      </div>

      {/* All Ratings with Comments */}
      {ratings && ratings.length > 0 && (
        <div className="mb-4 border-t border-gray-200 pt-4">
          <h4 className="text-sm font-medium text-gray-900 mb-3">All Ratings & Reviews</h4>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {ratings.map((rating, index) => (
              <div key={index} className="bg-gray-50 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <div className="h-6 w-6 rounded-full bg-primary-500 flex items-center justify-center">
                      <span className="text-white text-xs font-medium">
                        {rating.user?.firstName?.[0]}{rating.user?.lastName?.[0] || 'U'}
                      </span>
                    </div>
                    <span className="text-sm font-medium text-gray-900">
                      {rating.user?.firstName || 'Unknown'} {rating.user?.lastName || 'User'}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <StarIcon
                        key={star}
                        className={`h-4 w-4 ${
                          star <= rating.rating ? 'text-yellow-400' : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {rating.review && (
                  <p className="text-sm text-gray-600">{rating.review}</p>
                )}
                <p className="text-xs text-gray-400 mt-1">
                  {new Date(rating.createdAt || Date.now()).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User Rating */}
      {user && (
        <div className="border-t border-gray-200 pt-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-gray-900">
              {userRating ? 'Your Rating:' : 'Rate this Project:'}
            </p>
            {!showReviewForm && (
              <button
                onClick={() => setShowReviewForm(true)}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                {userRating ? 'Update Rating' : 'Add Rating'}
              </button>
            )}
          </div>

          {showReviewForm ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Your Rating
                </label>
                {renderStars(true)}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Review (optional)
                </label>
                <textarea
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                  rows="3"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Share your experience with this project..."
                  maxLength="500"
                />
              </div>

              <div className="flex space-x-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Rating'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            userRating && (
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <span className="text-sm font-medium text-gray-900">Your Rating:</span>
                  {renderStars(false)}
                </div>
                {userRating.review && (
                  <p className="text-sm text-gray-600">{userRating.review}</p>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

export default RatingComponent;
